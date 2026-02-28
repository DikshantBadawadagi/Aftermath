import { toast as sonnerToast } from "sonner"; // Sonner for Next.js

export const toast = (message, options = {}) => {
  // Handle both string type shorthand and full options object
  let toastOptions = {};
  
  if (typeof options === "string") {
    // If second argument is a string, treat it as type
    toastOptions = { type: options };
  } else if (typeof options === "object") {
    // If second argument is an object, use it as options
    // Map variant to type for sonner compatibility
    if (options.variant === "destructive") {
      toastOptions = { type: "error", ...options };
    } else {
      toastOptions = { ...options };
    }
  }
  
  sonnerToast(message, toastOptions);
};
