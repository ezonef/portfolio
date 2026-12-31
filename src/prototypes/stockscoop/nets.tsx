"use client";

import { useState } from "react";
import { Group, Mark, Row, SearchField, Sheet } from "./ui";
import { chainOf, type Network } from "./wallet";
import type { Wallet } from "./store";
import s from "./stockscoop.module.css";

/** A network a coin can travel by. Two networks can share one address format, so the address alone does not always say which */
export type Net = { id: string; chain: Network; name: string; tag: string; mark: string; color: string; fee: number; min: number; eta: string; by: string; /** Blocks before a deposit counts */ blocks: number };
const TRON = { chain: "Tron", tag: "TRX", mark: "trx", color: "#e50914" } as const;
const ETHER = { chain: "Ethereum", tag: "ETH", mark: "Ξ", color: "#627eea" } as const;
const BSC = { chain: "Ethereum", tag: "BSC", mark: "bsc", color: "#e0a800" } as const;
// networks that share Ethereum's address format: cheaper and faster, and the same address on each
const ARB = { chain: "Ethereum", tag: "ARB", mark: "ARB", color: "#213147", id: "arb", name: "Arbitrum One" } as const;
const OP = { chain: "Ethereum", tag: "OP", mark: "OP", color: "#ff0420", id: "op", name: "Optimism" } as const;
const BASE = { chain: "Ethereum", tag: "BASE", mark: "base", color: "#0052ff", id: "base", name: "Base" } as const;
const POL = { chain: "Ethereum", tag: "POL", mark: "pol", color: "#8247e5", id: "pol", name: "Polygon" } as const;
const AVAX = { chain: "Ethereum", tag: "AVAX", mark: "avax", color: "#e84142", id: "avax", name: "Avalanche C-Chain" } as const;
const ZK = { chain: "Ethereum", tag: "ZK", mark: "ZK", color: "#1e2a5a", id: "zk", name: "zkSync Era" } as const;
const LINEA = { chain: "Ethereum", tag: "LINEA", mark: "LN", color: "#2b2b30", id: "linea", name: "Linea" } as const;
const SCROLL = { chain: "Ethereum", tag: "SCR", mark: "SC", color: "#c08a4e", id: "scroll", name: "Scroll" } as const;
const MANTLE = { chain: "Ethereum", tag: "MNT", mark: "MNT", color: "#1c5c55", id: "mantle", name: "Mantle" } as const;
const CELO = { chain: "Ethereum", tag: "CELO", mark: "CE", color: "#5a8f3c", id: "celo", name: "Celo" } as const;
const OPBNB = { chain: "Ethereum", tag: "OPBNB", mark: "bsc", color: "#b07f00", id: "opbnb", name: "opBNB" } as const;
const BEP20 = { ...BSC, id: "bep20", name: "BNB Smart Chain (BEP20)" } as const;
const ERC20 = { ...ETHER, id: "erc20", name: "Ethereum (ERC20)" } as const;
const TRC20 = { ...TRON, id: "trc20", name: "Tron (TRC20)" } as const;
const SPL = { id: "spl", chain: "Solana", tag: "SOL", mark: "◎", color: "#101014", name: "Solana (SPL)" } as const;
/** How long a network takes, and when a withdrawal sent now is there */
const PACE: Record<string, [eta: string, by: string, blocks: number]> = {
  btc: ["About 30 min", "10:11:14", 2],
  erc20: ["About 5 min", "9:46:14", 12],
  trc20: ["About 2 min", "9:43:14", 20],
  bep20: ["About 1 min", "9:42:14", 15],
  spl: ["About 1 min", "9:42:14", 1],
  avax: ["About 1 min", "9:42:14", 12],
  pol: ["About 3 min", "9:44:14", 100],
  zk: ["About 2 min", "9:43:14", 20],
  linea: ["About 2 min", "9:43:14", 20],
  scroll: ["About 2 min", "9:43:14", 20],
};
type Rail = Pick<Net, "id" | "chain" | "name" | "tag" | "mark" | "color">;
/** A coin on a network: the fee and the smallest amount are in the coin */
const on = (net: Rail, fee: number, min: number): Net => {
  const [eta, by, blocks] = PACE[net.id] ?? ["About 1 min", "9:42:14", 20];
  return { ...net, fee, min, eta, by, blocks };
};
/** The coin's own network first */
export const NETS: Record<string, Net[]> = {
  usdt: [on(TRC20, 2, 10), on(ERC20, 4.5, 20), on(BEP20, 0.1, 10), on(SPL, 1, 10), on(ARB, 0.15, 10), on(OP, 0.15, 10), on(POL, 0.2, 10), on(AVAX, 0.2, 10), on(MANTLE, 0.1, 10), on(CELO, 0.1, 10), on(OPBNB, 0.05, 10)],
  btc: [on({ id: "btc", chain: "Bitcoin", tag: "BTC", mark: "₿", color: "#f08c16", name: "Bitcoin" }, 0.00005, 0.0005), on(BEP20, 0.000004, 0.0001), on(ERC20, 0.00006, 0.0005), on(SPL, 0.00001, 0.0001), on(ARB, 0.000005, 0.0001), on(BASE, 0.000005, 0.0001)],
  eth: [on(ERC20, 0.001, 0.01), on(ARB, 0.00004, 0.002), on(BASE, 0.00004, 0.002), on(OP, 0.00004, 0.002), on(ZK, 0.00005, 0.002), on(BEP20, 0.00005, 0.002), on(LINEA, 0.00005, 0.002), on(SCROLL, 0.00006, 0.002), on(POL, 0.0001, 0.002), on(SPL, 0.0002, 0.002)],
  sol: [on({ ...SPL, name: "Solana" }, 0.001, 0.1), on(BEP20, 0.0008, 0.05), on(ERC20, 0.02, 0.2), on(BASE, 0.001, 0.05), on(ARB, 0.001, 0.05)],
  bnb: [on(BEP20, 0.0005, 0.01), on(OPBNB, 0.0001, 0.01), on(ERC20, 0.005, 0.05), on(SPL, 0.001, 0.02)],
  xrp: [on(BEP20, 0.2, 10), on(ERC20, 1.5, 20), on(BASE, 0.1, 10), on(SPL, 0.3, 10)],
  doge: [on(BEP20, 0.6, 30), on(BASE, 0.5, 20), on(ERC20, 12, 60), on(SPL, 2, 20)],
  trx: [on({ ...TRC20, name: "Tron" }, 1, 20), on(BEP20, 0.8, 20), on(ERC20, 15, 60)],
  avax: [on(AVAX, 0.01, 0.2), on(BEP20, 0.005, 0.2), on(ERC20, 0.1, 1), on(SPL, 0.02, 0.2)],
  link: [on(ERC20, 0.3, 1), on(ARB, 0.02, 0.5), on(BASE, 0.02, 0.5), on(OP, 0.02, 0.5), on(POL, 0.03, 0.5), on(AVAX, 0.03, 0.5), on(BEP20, 0.02, 0.5)],
  usdc: [on(ERC20, 4.5, 20), on(BASE, 0.1, 10), on(ARB, 0.15, 10), on(SPL, 0.5, 10), on(OP, 0.15, 10), on(POL, 0.2, 10), on(AVAX, 0.2, 10), on(BEP20, 0.1, 10), on(ZK, 0.15, 10), on(LINEA, 0.15, 10)],
};
export const NetMark = ({ net, size = 32 }: { net: Net; size?: number }) => <Mark mark={net.mark} color={net.color} size={size} />;

/** Choosing a network. Half a screen tall whatever is found, so the rows are where the thumb is; `off` says why one can't be picked */
export function NetSheet({ title, nets, value, sub, off, footer, onPick, onClose }: { title: string; nets: Net[]; value?: string | null; sub: (n: Net) => string; off?: (n: Net) => string | undefined; footer: string; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const v = q.trim().toLowerCase();
  const hits = nets.filter((n) => `${n.name} ${n.tag}`.toLowerCase().includes(v));
  return (
    <Sheet title={title} detent="medium" onClose={onClose}>
      <div className={s.sheetSearch}><SearchField value={q} onChange={setQ} label="Search networks" placeholder="Search networks" /></div>
      <Group footer={hits.length ? footer : undefined}>
        {hits.map((n) => {
          const why = off?.(n);
          return <Row key={n.id} lead={<NetMark net={n} />} title={n.name} sub={why ?? sub(n)} checked={n.id === value} onClick={why ? undefined : () => onPick(n.id)} />;
        })}
        {!hits.length && <div className={s.empty}><p>No network by that name for this coin.</p></div>}
      </Group>
    </Sheet>
  );
}

/** A network by its chain, where there is no coin to say which */
export const ChainMark = ({ chain, size }: { chain?: string; size: number }) => {
  const net = Object.values(NETS).flat().find((n) => n.chain === chain);
  return net ? <NetMark net={net} size={size} /> : null;
};
/** What a wallet outside the exchange can receive, each coin with its network */
export const takes = (w: Wallet) => Object.keys(NETS).flatMap((coin) => ownFor([w], coin).map(({ net }) => ({ coin, net })));

/** The user's own wallets this coin can go to */
export const ownFor = (ws: Wallet[], coin: string) =>
  ws.flatMap((w) => {
    const net = w.address ? NETS[coin].find((n) => n.chain === (w.net ?? chainOf(w.address!))) : undefined;
    return net ? [{ w, net }] : [];
  });
/** Where coins sent to the exchange account go, by network. Made up, in the right format */
export const DEPOSIT_ADDRESS: Record<Network, string> = {
  Tron: "TVxcwrWVZweDCtZXhgsC7VLA6btymh3fSV",
  Ethereum: "0x50211670eae679f02e8d28a79023c39c200661fc",
  Solana: "nST5dhDrkJN6LN1Tq89Gn714WtYCkcDVZDor9TiR8STE",
  Bitcoin: "bc1q0km2fdt73afwj0pls556fh0rrx9y9sdamghece",
};
export const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
