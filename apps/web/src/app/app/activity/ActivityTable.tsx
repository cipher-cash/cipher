import { explorerTxUrl } from "@cipher-protocol/chain-config";
import { formatEther } from "viem";
import type { ApiEvent } from "@/lib/protocol";

export function ActivityTable({ rows, chainId }: { rows: ApiEvent[]; chainId: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="text-left text-xs tracking-wide text-subtle uppercase">
            <th scope="col" className="py-2 font-medium">
              Event
            </th>
            <th scope="col" className="py-2 font-medium">
              Block
            </th>
            <th scope="col" className="py-2 font-medium">
              Amount
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Transaction
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const url = explorerTxUrl(chainId, e.txHash);
            return (
              <tr key={`${e.txHash}-${e.logIndex}`} className="border-t border-border/70">
                <td className="py-2.5 font-semibold">{e.event}</td>
                <td className="py-2.5 font-mono text-muted">{e.blockNumber}</td>
                <td className="py-2.5">{formatEther(BigInt(e.value))}</td>
                <td className="py-2.5 text-right font-mono text-xs">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-accent hover:underline"
                    >
                      {e.txHash.slice(0, 10)}…
                    </a>
                  ) : (
                    `${e.txHash.slice(0, 10)}…`
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
