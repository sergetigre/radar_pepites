// Change à chaque demande faite sur /suivi (revalidatePath). Le PC le lit en
// continu : la réponse vient du cache, sans réveiller la base, et n'apprend
// rien à qui la lirait.
export const dynamic = "force-static";

export const GET = () => new Response(String(Date.now()), { headers: { "Content-Type": "text/plain" } });
