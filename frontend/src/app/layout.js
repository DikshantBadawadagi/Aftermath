"use client";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Provider } from "react-redux";
import store from "../redux/store";
import { Toaster } from "@/components/ui/toaster";
import { useCallback, useEffect, useRef, useState } from "react";
import { Globe, ChevronDown } from "lucide-react";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const LANGUAGES = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "hi", label: "Hindi", flag: "🇮🇳" },
  { code: "mr", label: "Marathi", flag: "🇮🇳" },
  { code: "te", label: "Telugu", flag: "🇮🇳" },
  { code: "ta", label: "Tamil", flag: "🇮🇳" },
  { code: "kn", label: "Kannada", flag: "🇮🇳" },
  { code: "ml", label: "Malayalam", flag: "🇮🇳" },
  { code: "gu", label: "Gujarati", flag: "🇮🇳" },
  { code: "pa", label: "Punjabi", flag: "🇮🇳" },
  { code: "bn", label: "Bengali", flag: "🇮🇳" },
  { code: "es", label: "Spanish", flag: "🇪🇸" },
  { code: "fr", label: "French", flag: "🇫🇷" },
];

function GoogleTranslateWidget() {
  const [open, setOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState("en");
  const [position, setPosition] = useState({ x: 16, y: 16 });
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const suppressToggleRef = useRef(false);

  const clampPosition = useCallback((x, y) => {
    if (typeof window === "undefined") return { x, y };
    const widgetWidth = 220;
    const widgetHeight = 56;
    const minX = 8;
    const minY = 8;
    const maxX = Math.max(minX, window.innerWidth - widgetWidth - 8);
    const maxY = Math.max(minY, window.innerHeight - widgetHeight - 8);
    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(maxY, Math.max(minY, y)),
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("translate_widget_position");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPosition(clampPosition(Number(parsed.x) || 16, Number(parsed.y) || 16));
      } catch {
        setPosition(clampPosition(window.innerWidth - 220, 16));
      }
      return;
    }
    setPosition(clampPosition(window.innerWidth - 220, 16));
  }, [clampPosition]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("translate_widget_position", JSON.stringify(position));
  }, [position]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setPosition((prev) => clampPosition(prev.x, prev.y));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [clampPosition]);

  const handlePointerMove = useCallback((e) => {
    if (!dragRef.current.active) return;
    const deltaX = e.clientX - dragRef.current.startX;
    const deltaY = e.clientY - dragRef.current.startY;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      dragRef.current.moved = true;
    }
    const next = clampPosition(
      dragRef.current.originX + deltaX,
      dragRef.current.originY + deltaY
    );
    setPosition(next);
  }, [clampPosition]);

  const stopDragging = useCallback(() => {
    if (!dragRef.current.active) return;
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", stopDragging);
    if (dragRef.current.moved) {
      suppressToggleRef.current = true;
      setTimeout(() => {
        suppressToggleRef.current = false;
      }, 0);
    }
    dragRef.current.active = false;
  }, [handlePointerMove]);

  const startDragging = useCallback((e) => {
    if (e.button !== 0) return;
    dragRef.current.active = true;
    dragRef.current.moved = false;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.originX = position.x;
    dragRef.current.originY = position.y;
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
  }, [handlePointerMove, position.x, position.y, stopDragging]);

  useEffect(() => {
    if (window.googleTranslateInitialized) return;

    // Create hidden container for Google Translate
    let hiddenContainer = document.getElementById("google_translate_element");
    if (!hiddenContainer) {
      hiddenContainer = document.createElement("div");
      hiddenContainer.id = "google_translate_element";
      hiddenContainer.style.display = "none";
      document.body.appendChild(hiddenContainer);
    }

    // Hide Google Translate default UI
    if (!document.getElementById("google-translate-hide-styles")) {
      const style = document.createElement("style");
      style.id = "google-translate-hide-styles";
      style.textContent = `
        .goog-te-banner-frame,
        .goog-te-gadget,
        .goog-te-gadget-simple,
        .skiptranslate {
          display: none !important;
        }
        body {
          top: 0 !important;
        }
        .goog-te-banner-frame.skiptranslate {
          display: none !important;
        }
        .goog-te-gadget-icon {
          display: none !important;
        }
        #google_translate_element {
          display: none !important;
        }
      `;
      document.head.appendChild(style);
    }

    // Define callback
    if (!window.googleTranslateElementInit) {
      window.googleTranslateElementInit = () => {
        if (!window.googleTranslateInstance) {
          try {
            window.googleTranslateInstance =
              new window.google.translate.TranslateElement(
                {
                  pageLanguage: "en",
                  includedLanguages: LANGUAGES.map((l) => l.code).join(","),
                  layout:
                    window.google.translate.TranslateElement.InlineLayout.SIMPLE,
                  autoDisplay: false,
                },
                "google_translate_element"
              );
          } catch (error) {
            console.error("Error initializing Google Translate:", error);
          }
        }
      };
    }

    // Load script once
    if (!document.querySelector('script[src*="translate.google.com"]')) {
      const script = document.createElement("script");
      script.src =
        "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      script.async = true;
      document.body.appendChild(script);
      window.googleTranslateInitialized = true;
    }
  }, []);

  const changeLanguage = (langCode) => {
    setCurrentLang(langCode);
    setOpen(false);

    // Trigger Google Translate language change via its internal cookie
    const googleFrame = document.querySelector(".goog-te-combo");
    if (googleFrame) {
      googleFrame.value = langCode;
      googleFrame.dispatchEvent(new Event("change"));
    } else {
      // Fallback: set cookie directly
      document.cookie = `googtrans=/en/${langCode}; path=/`;
      document.cookie = `googtrans=/en/${langCode}; path=/; domain=${window.location.hostname}`;
      window.location.reload();
    }
  };

  const activeLang = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];

  return (
    <div className="fixed z-[9999]" style={{ left: `${position.x}px`, top: `${position.y}px` }}>
      <button
        onPointerDown={startDragging}
        onClick={() => {
          if (suppressToggleRef.current) return;
          setOpen(!open);
        }}
        className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-full shadow-lg hover:shadow-xl transition-all text-sm font-medium text-gray-700 dark:text-gray-200 cursor-move active:cursor-grabbing select-none"
      >
        <Globe className="h-4 w-4 text-purple-500" />
        <span>{activeLang.flag}</span>
        <span className="hidden sm:inline">{activeLang.label}</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-[9999] py-1 max-h-72 overflow-y-auto">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => changeLanguage(lang.code)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors ${
                  currentLang === lang.code
                    ? "bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 font-medium"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
              >
                <span className="text-lg">{lang.flag}</span>
                {lang.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function RootLayout({ children }) {
  return (
    <Provider store={store}>
      <html lang="en">
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
          <GoogleTranslateWidget />
          {children}
          <Toaster />
        </body>
      </html>
    </Provider>
  );
}
