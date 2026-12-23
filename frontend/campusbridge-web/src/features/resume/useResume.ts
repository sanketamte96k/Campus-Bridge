import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import {
  deleteMyResume,
  getMyResume,
  uploadResume,
} from '../../services/resumeService';
import type { ResumeMetadata } from '../../types';

export function useMyResume() {
  const { user } = useAuth();

  return useQuery<ResumeMetadata | null>({
    queryKey: ['student-resume', user?.id],
    queryFn: getMyResume,
    enabled: Boolean(user?.id && user.role === 'STUDENT'),
  });
}

export function useUploadResume() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (percent: number) => void;
    }) => uploadResume(file, onProgress),
    onSuccess: (data) => {
      queryClient.setQueryData(['student-resume', user?.id], data);
      void queryClient.invalidateQueries({ queryKey: ['student-resume', user?.id] });
    },
  });
}

export function useDeleteResume() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteMyResume,
    onSuccess: () => {
      queryClient.setQueryData(['student-resume', user?.id], null);
      void queryClient.invalidateQueries({ queryKey: ['student-resume', user?.id] });
    },
  });
}
