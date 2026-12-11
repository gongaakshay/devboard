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
                script {
                    def result = sh(
                        returnStatus: true,
                        script: '''
                            REPORT_DIR="reports/security-$BUILD_NUMBER"
                            mkdir -p "$REPORT_DIR"
                            blocked=0
                            review=0

                            for service in frontend backend ai-service; do
                                echo "========== $service =========="

                                if ! trivy image --scanners vuln --severity HIGH,CRITICAL --exit-code 0 --timeout 10m --format json --output "$REPORT_DIR/$service.json" "devboard-ci/$service:$IMAGE_TAG"; then
                                    blocked=1
                                    continue
                                fi

                                code=0
                                python3 scripts/security-gate.py "$REPORT_DIR/$service.json" > "$REPORT_DIR/$service-policy.txt" || code=$?

                                cat "$REPORT_DIR/$service-policy.txt"

                                case "$code" in
                                    0) ;;
                                    2) review=1 ;;
                                    *) blocked=1 ;;
                                esac
                            done

                            if [ "$blocked" -eq 1 ]; then
                                exit 1
                            fi

                            if [ "$review" -eq 1 ]; then
                                exit 2
                            fi

                            exit 0
                        '''
                    )

                    archiveArtifacts artifacts: "reports/security-${env.BUILD_NUMBER}/*"

                    if (result == 2) {
                        def approval = timeout(time: 10, unit: 'MINUTES') {
                            input(
                                message: 'Review archived unfixed HIGH findings. Accept residual risk for local testing only?',
                                ok: 'Accept Risk',
                                submitter: 'admin',
                                submitterParameter: 'APPROVER',
                                parameters: [
                                    text(
                                        name: 'JUSTIFICATION',
                                        defaultValue: '',
                                        description: 'Record reviewed findings, exposure, mitigation and review date.'
                                    )
                                ]
                            )
                        }

                        if (!approval.JUSTIFICATION?.trim()) {
                            error('Risk justification is mandatory')
                        }

                        writeFile(
                            file: "reports/security-${env.BUILD_NUMBER}/risk-approval.txt",
                            text: "Build: ${env.BUILD_NUMBER}\nCommit: ${env.IMAGE_TAG}\nApprover: ${approval.APPROVER}\nScope: Local testing only\nJustification: ${approval.JUSTIFICATION}\n"
                        )

                        echo 'Residual risk accepted for local testing'
                    } else if (result != 0) {
                        error('Security policy blocked the build')
                    } else {
                        echo 'Security policy passed without exceptions'
                    }
                }
            }
            post {
                always {
                    archiveArtifacts artifacts: "reports/security-${env.BUILD_NUMBER}/*", allowEmptyArchive: true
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
