import { endSession } from "@/lib/auth";
import { publicRoute } from "@/lib/route";

export const POST = publicRoute(endSession);
