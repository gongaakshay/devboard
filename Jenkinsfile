pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
        timeout(time: 40, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        NODE_IMAGE = 'node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb'
        GO_IMAGE = 'golang:1.26-alpine'
        PYTHON_IMAGE = 'python:3.13-slim'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm

                script {
                    env.IMAGE_TAG = sh(
                        script: 'git rev-parse --short HEAD',
                        returnStdout: true
                    ).trim()
                }

                sh 'git log -1 --oneline'
            }
        }

        stage('Validation') {
            steps {
                sh '''
                    docker version
                    test -f frontend/Dockerfile
                    test -f backend/Dockerfile
                    test -f ai-service/Dockerfile
                    echo "Project validation successful"
                '''
            }
        }

        stage('Frontend Tests') {
            steps {
                sh '''
                    docker build \
                        --build-arg NODE_BUILD_IMAGE="$NODE_IMAGE" \
                        --target build \
                        -t devboard-ci/frontend-test:$IMAGE_TAG \
                        frontend

                    docker run --rm \
                        --entrypoint sh \
                        devboard-ci/frontend-test:$IMAGE_TAG \
                        -ec 'npm run lint && npm test'
                '''
            }
        }

        stage('Backend Tests') {
            steps {
                sh '''
                    docker build \
                        --build-arg GO_IMAGE="$GO_IMAGE" \
                        --target builder \
                        -t devboard-ci/backend-test:$IMAGE_TAG \
                        backend

                    docker run --rm \
                        --entrypoint sh \
                        devboard-ci/backend-test:$IMAGE_TAG \
                        -ec 'go vet ./... && go test -v ./...'
                '''
            }
        }

        stage('AI Service Tests') {
            steps {
                sh '''
                    docker run --rm \
                        -v "$WORKSPACE/ai-service:/src:ro" \
                        -v devboard-ci-pip-cache:/root/.cache/pip \
                        -w /src \
                        -e PYTHONDONTWRITEBYTECODE=1 \
                        "$PYTHON_IMAGE" \
                        sh -ec '
                            pip install --retries 5 --timeout 30 --require-hashes \
                                --only-binary :all: \
                                -r requirements.lock \
                                -r requirements-dev.lock

                            python -m pytest -v \
                                -p no:cacheprovider
                        '
                '''
            }
        }

        stage('Docker Build') {
            steps {
                sh '''
                    docker build \
                        --build-arg NODE_BUILD_IMAGE="$NODE_IMAGE" \
                        -t devboard-ci/frontend:$IMAGE_TAG \
                        frontend

                    docker build \
                        --build-arg GO_IMAGE="$GO_IMAGE" \
                        -t devboard-ci/backend:$IMAGE_TAG \
                        backend

                    docker build \
                        -t devboard-ci/ai-service:$IMAGE_TAG \
                        ai-service

                    docker images \
                        --filter "reference=devboard-ci/*:$IMAGE_TAG"
                '''
            }
        }

        stage('Trivy Security Gate') {
            steps {
                sh '''
                    REPORT_DIR="reports/security-$BUILD_NUMBER"
                    mkdir -p "$REPORT_DIR"
                    failed=0

                    for service in frontend backend ai-service; do
                        echo "Scanning $service"

                        if trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 1 --timeout 10m --format table --output "$REPORT_DIR/$service.txt" "devboard-ci/$service:$IMAGE_TAG"; then
                            echo "Security gate passed: $service"
                        else
                            echo "Security gate failed or scan errored: $service"
                            failed=1
                        fi
                    done

                    exit "$failed"
                '''
            }
            post {
                always {
                    archiveArtifacts artifacts: "reports/security-${env.BUILD_NUMBER}/*.txt", allowEmptyArchive: true
                }
            }
        }

    }

    post {
        success {
            echo 'SUCCESS: All tests and Docker builds passed.'
        }

        failure {
            echo 'FAILURE: Review the failed stage and console output.'
        }

        always {
            echo 'DevBoard CI pipeline execution completed.'
        }
    }
}
