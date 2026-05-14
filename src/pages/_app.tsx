import "~/styles/globals.css";

import { type AppType } from "next/app";
import Head from "next/head";
import { Inter } from "next/font/google";

import { TRPCReactProvider } from "~/trpc/react";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const App: AppType = ({ Component, pageProps }) => {
  return (
    <TRPCReactProvider>
      <Head>
        <title>Isabel Starter</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1"
        />
      </Head>
      <div className={`${inter.variable} font-sans min-h-screen antialiased`}>
        <Component {...pageProps} />
      </div>
    </TRPCReactProvider>
  );
};

export default App;
