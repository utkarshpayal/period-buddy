import { useCallback, useState } from "react";
import { useAuth } from "../components/auth-context";
import { authApi, getFriendlyErrorMessage } from "../lib/api";
import { haptics } from "../lib/haptics";
import { showErrorToast } from "../lib/toast";

/**
 * How the person appears in Community. Anonymous mode (on by default) hides
 * their name everywhere, older posts included; the server enforces it. With
 * it off, new posts and replies show the first name unless that one post is
 * made anonymous.
 */
export function useCommunityIdentity() {
  const { user, updateUser } = useAuth();
  // The tapped value until the server answers.
  const [pending, setPending] = useState<boolean | null>(null);
  const firstName = user?.firstName?.trim() || null;
  const anonymousMode = pending ?? user?.anonymousCommunityMode ?? true;

  const setAnonymousMode = useCallback(
    async (next: boolean) => {
      setPending(next);
      haptics.select();
      try {
        updateUser(await authApi.updateProfile({ anonymousCommunityMode: next }));
        return true;
      } catch (error) {
        showErrorToast(getFriendlyErrorMessage(error), "Couldn't save");
        return false;
      } finally {
        setPending(null);
      }
    },
    [updateUser],
  );

  return { firstName, anonymousMode, setAnonymousMode, saving: pending !== null };
}
