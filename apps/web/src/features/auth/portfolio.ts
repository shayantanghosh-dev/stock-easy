/** Demo flag is public configuration; server enforces read-only access. */
export const portfolioEnabled = process.env.NEXT_PUBLIC_PORTFOLIO_DEMO === "true";
export const isPortfolioGuest = (user: {id?: string;shopId?: string | null} | null | undefined) =>
  user?.id === "5aeadca1-9ac2-483b-8dc3-dacdb02535e6" || user?.shopId === "3ca5f821-81ce-40e1-b88a-b2ee988180b2";
