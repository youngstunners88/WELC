export const PORT: number;
export const IDS: Record<
  | "owner"
  | "teacherPark"
  | "teacherPendingChoi"
  | "studentKim"
  | "studentLee"
  | "classSpeaking"
  | "classInterview"
  | "sessionTodayPast"
  | "sessionTodayLater"
  | "sessionEarlier",
  string
>;
export function ownerUser(): Record<string, unknown>;
export function buildFixtures(now?: Date): Record<string, unknown>;
export function createMockServer(): import("node:http").Server;
