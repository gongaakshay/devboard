import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

// On the advanced branch these hooks hit the Go + Postgres backend through the
// gateway (/api/*). The component-facing API is identical to the fundamentals
// branch — only this data layer changed (mock store → real REST calls).

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/api/projects'),
  });
}

export function useAllProjectTasks(projects = []) {
  const queries = useQueries({
    queries: projects.map((project) => ({
      queryKey: ['tasks', project.id],
      queryFn: () => api.get(`/api/tasks?project_id=${project.id}`),
    })),
  });
  return {
    tasks: queries.flatMap((query) => query.data?.tasks || []),
    isLoading: queries.some((query) => query.isLoading),
    error: queries.find((query) => query.error)?.error,
  };
}

export function useTasks(projectId) {
  return useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => api.get(`/api/tasks?project_id=${projectId}`),
    enabled: !!projectId,
  });
}

export function useCreateTask(projectId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/api/tasks', { ...body, project_id: projectId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.patch(`/api/tasks/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/api/projects', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });
}

export function useEmployees(enabled = true) {
  return useQuery({
    queryKey: ['employees'],
    queryFn: () => api.get('/api/employees'),
    enabled,
  });
}

export function useNotifications() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => api.get('/api/notifications'),
    enabled: !!user,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

export function useTaskNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['notifications', user?.id];
  const query = useNotifications();
  const markReadMutation = useMutation({
    mutationFn: ({ id, is_read }) => api.patch(`/api/notifications/${id}`, { is_read }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const markAllReadMutation = useMutation({
    mutationFn: () => api.post('/api/notifications/read-all', {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const notifications = query.data?.notifications || [];

  return {
    notifications,
    unreadCount: query.data?.unread_count
      ?? notifications.filter((item) => !item.is_read).length,
    isRead: (id) => notifications.find((item) => item.id === id)?.is_read ?? false,
    markRead: (id) => markReadMutation.mutate({ id, is_read: true }),
    markAllRead: () => markAllReadMutation.mutate(),
    isMarkingAllRead: markAllReadMutation.isPending,
    isLoading: query.isLoading,
    error: query.error || markReadMutation.error || markAllReadMutation.error,
  };
}
