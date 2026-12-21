// src/utils/pwa.ts
export const registerServiceWorker = async () => {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('SW registered: ', registration);
      return registration;
    } catch (error) {
      console.error('SW registration failed: ', error);
    }
  }
};

export const unregisterServiceWorker = async () => {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      await registration.unregister();
    }
  }
};

export const isPWA = () => {
  // Check if running as PWA
  return window.matchMedia('(display-mode: standalone)').matches || 
         // @ts-ignore - navigator.standalone is iOS specific
         navigator.standalone === true ||
         document.referrer.includes('android-app://');
};

export const promptForInstall = () => {
  // Logic to prompt user to install PWA
  // This would typically involve showing a custom install prompt
  // when the beforeinstallprompt event fires
  let deferredPrompt: Event | null = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent the mini-infobar from appearing on mobile
    e.preventDefault();
    // Stash the event so it can be triggered later
    deferredPrompt = e;
    // Show install button or notification
    showInstallPromotion();
  });

  function showInstallPromotion() {
    // In a real app, you would show a UI element to trigger installation
    console.log('Install prompt available');
  }

  return deferredPrompt;
};