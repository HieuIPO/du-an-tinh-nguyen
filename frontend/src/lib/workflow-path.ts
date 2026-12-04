import { activityDetailPath } from "./activity-query.ts";

export function registrationListPath(activityId: string): string {
  return `${activityDetailPath(activityId)}/registrations`;
}

export function registrationStatusPath(registrationId: string): string {
  activityDetailPath(registrationId);
  return `/api/v1/registrations/${registrationId}/status`;
}
