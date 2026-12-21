'use client';

/** "Find my photos": the photos a signed-in guest is tagged in, and adding or removing their own tag. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';

const MY_PHOTOS_KEY = ['my-photos'];

export function useMyPhotos(enabled: boolean) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: MY_PHOTOS_KEY, queryFn: api.me.photos.list, enabled });
  const tagging = useMutation({
    mutationFn: ({ photoId, me }: { photoId: string; me: boolean }) =>
      me ? api.me.photos.tag(photoId) : api.me.photos.untag(photoId),
    onSuccess: async (_result, { me }) => {
      await queryClient.invalidateQueries({ queryKey: MY_PHOTOS_KEY });
      toast(me ? 'Saved to your photos' : 'Removed from your photos');
    },
    onError: (error) => toast(errorMessage(error), 'danger'),
  });
  return { query, setTagged: tagging.mutate, busy: tagging.isPending };
}
