import type { ReactNode } from "react";

/** Sign-in marks, drawn as their owners give them */
export function AppleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

export function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

/** Coinbase's mark: a ring with a square cut in it, open to the right */
export function CoinbaseLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" aria-hidden>
      <path d="M20.6 9.2a9 9 0 1 0 0 5.6" />
    </svg>
  );
}

const coin = (body: ReactNode) => function CoinLogo() {
  return <svg width="100%" height="100%" viewBox="0 0 24 24" aria-hidden>{body}</svg>;
};
/** Coins and networks, by the mark they are stored with. The colour under them is the asset's own */
export const COIN_LOGO: Record<string, () => ReactNode> = {
  "₮": coin(<><path fill="#fff" d="M7.4 6.2h9.2l3.4 4.7-8 7.5-8-7.5z" /><path fill="#009393" d="M8.6 7.9h6.8v1.7h-2.5v1c2 .1 3.5.5 3.5 1s-1.500.9-3.500 1v3h-1.800v-3c-2-.1-3.500-.5-3.500-1s1.500-.9 3.500-1v-1H8.600z" /><path fill="none" stroke="#fff" strokeWidth=".5" d="M8.500 11.600c.4.400 1.800.6 3.500.6s3.100-.2 3.500-.6" /></>),
  "₿": coin(<text x="12" y="16.600" textAnchor="middle" fontSize="13.500" fontWeight="700" fill="#fff" transform="rotate(12 12 12)">₿</text>),
  "Ξ": coin(<g fill="#fff"><path d="M12 4.200v5.700l4.800 2.200z" opacity=".6" /><path d="M12 4.200 7.200 12.100 12 9.900z" /><path d="M12 15.900v3.900l4.800-6.700z" opacity=".6" /><path d="M12 19.800v-3.900l-4.800-2.800z" /><path d="m12 15 4.800-2.900L12 9.900z" opacity=".25" /><path d="M7.200 12.100 12 15V9.900z" opacity=".6" /></g>),
  "◎": coin(<><defs><linearGradient id="ss-sol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#9945ff" /><stop offset="1" stopColor="#14f195" /></linearGradient></defs><path fill="url(#ss-sol)" d="M8.300 7h10l-2.200 2.300h-10zM6.100 10.850h10l2.200 2.300h-10zM8.300 14.700h10L16.100 17h-10z" /></>),
  trx: coin(<path fill="none" stroke="#fff" strokeWidth="1.100" strokeLinejoin="round" d="M6 6.800 16 8.700l2.800 2.600L11 19zM6 6.800l6.300 5.300 6.500-.8M12.300 12.100 11 19M16 8.700l-3.700 3.400" />),
  base: coin(<path fill="#fff" d="M12 19a7 7 0 1 0-6.970-7.600h9.200v1.200h-9.200A7 7 0 0 0 12 19z" />),
  pol: coin(<path fill="none" stroke="#fff" strokeWidth="1.500" strokeLinejoin="round" d="m9 10 2.600 1.500v3L9 16l-2.600-1.500v-3zM15 8l2.600 1.500v3L15 14l-2.600-1.500v-3z" />),
  avax: coin(<path fill="#fff" d="M12 6 5.500 17h4.200L14 9.500zM15.500 13l-2.300 4h4.900z" />),
  bsc: coin(<path fill="#fff" d="m12 5.200 3.900 3.900-1.500 1.500L12 8.200l-2.400 2.400-1.500-1.500zM5.200 12l1.500-1.500L8.200 12l-1.500 1.500zm10.600 0 1.500-1.500 1.500 1.500-1.500 1.500zM12 10.300l1.700 1.700-1.700 1.700-1.700-1.700zm-3.900 4.600 1.500-1.500 2.400 2.400 2.400-2.400 1.500 1.500-3.900 3.900z" />),
};
