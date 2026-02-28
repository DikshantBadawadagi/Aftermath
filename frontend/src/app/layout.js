"use client";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Provider } from "react-redux";
import store from "../redux/store";
import { Toaster } from "@/components/ui/toaster";
import { useEffect, useState } from "react";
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
    <div className="fixed top-4 right-4 z-[9999]">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-full shadow-lg hover:shadow-xl transition-all text-sm font-medium text-gray-700 dark:text-gray-200"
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
