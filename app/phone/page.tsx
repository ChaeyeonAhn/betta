import { DEFAULT_ROOM } from "@/lib/protocol";
import { Phone } from "./Phone";

export const metadata = { title: "betta" };

// What visitors open from the QR code: /phone?room=betta
// SOCKET_URL (read per request) points phones at the betta server, e.g. a tunnel.
export default async function PhonePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const room = typeof params.room === "string" ? params.room : DEFAULT_ROOM;
  // Every phone text size is calc(N * var(--type, 1)): the phone's letters are a fifth larger than drawn.
  return (
    <div style={{ display: "contents", "--type": 1.2 } as React.CSSProperties}>
      <Phone room={room} socketUrl={process.env.SOCKET_URL ?? null} />
    </div>
  );
}
