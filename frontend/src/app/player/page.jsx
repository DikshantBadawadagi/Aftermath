"use client";
import { Suspense } from "react";
import BookReaderPage from "@/components/bookpage";

function BookReaderFallback() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="w-16 h-16 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin" />
    </div>
  );
}

export default function PlayerPage() {
  return (
    <Suspense fallback={<BookReaderFallback />}>
      <BookReaderPage />
    </Suspense>
  );
}
