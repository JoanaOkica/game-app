"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiClientError } from "@/lib/api/client";

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: api.me });
}

function showApiError(error: unknown) {
  if (error instanceof ApiClientError) {
    toast.error(error.message);
  } else {
    toast.error("Something went wrong — please try again.");
  }
}

/** Shared shape: run the mutation, refetch /api/me, toast on error. */
function useGameMutation<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  onSuccess?: (result: TResult) => void
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      onSuccess?.(result);
    },
    onError: showApiError,
  });
}

export function useAdopt(onDone?: () => void) {
  return useGameMutation(api.adopt, () => {
    toast.success("Welcome to the family! 🎉");
    onDone?.();
  });
}

export function useFeed() {
  return useGameMutation(api.feed, (r) =>
    toast.success(
      r.used.kind === "food" ? `Nom nom! ${r.used.name} was delicious.` : `So fun! Loved the ${r.used.name}.`
    )
  );
}

export function usePlay() {
  return useGameMutation(api.play, () => toast.success("That was fun! +happiness"));
}

export function usePurchase() {
  return useGameMutation(api.purchase, (r) => {
    if (r.duplicate) toast.info("That purchase already went through.");
    else toast.success("Purchased! Check your inventory.");
  });
}
