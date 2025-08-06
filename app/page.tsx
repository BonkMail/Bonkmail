"use client"

import { WalletProvider } from "./components/WalletProvider"
import { MainApp } from "./components/MainApp"
import { Toaster } from "@/components/ui/toaster"

export default function Home() {
  return (
    <WalletProvider>
      <div className="min-h-screen">
        <MainApp />
      </div>
      <Toaster />
    </WalletProvider>
  )
}
