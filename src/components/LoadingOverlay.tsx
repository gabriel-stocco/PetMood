import React from 'react';

interface PawLogoIconProps {
  className?: string;
}

export const PawLogoIcon: React.FC<PawLogoIconProps> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M32 33C24.5 33 19 38.8 19 45.2C19 49.4 22.4 52 26.5 52C28.8 52 30.5 51.1 32 51.1C33.5 51.1 35.2 52 37.5 52C41.6 52 45 49.4 45 45.2C45 38.8 39.5 33 32 33Z"
      stroke="currentColor"
      strokeWidth="4.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse
      cx="15.5"
      cy="29.5"
      rx="4.5"
      ry="6"
      transform="rotate(-22 15.5 29.5)"
      stroke="currentColor"
      strokeWidth="4"
    />
    <ellipse
      cx="25.5"
      cy="21"
      rx="4.5"
      ry="6.2"
      transform="rotate(-8 25.5 21)"
      stroke="currentColor"
      strokeWidth="4"
    />
    <ellipse
      cx="38.5"
      cy="21"
      rx="4.5"
      ry="6.2"
      transform="rotate(8 38.5 21)"
      stroke="currentColor"
      strokeWidth="4"
    />
    <ellipse
      cx="48.5"
      cy="29.5"
      rx="4.5"
      ry="6"
      transform="rotate(22 48.5 29.5)"
      stroke="currentColor"
      strokeWidth="4"
    />
  </svg>
);

/**
 * Global semi-transparent dark wait modal shown whenever the app is awaiting
 * a server response (reading, creating, updating, deleting, or authenticating).
 */
export const ServerLoadingModal: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Aguardando resposta do servidor"
      data-testid="server-loading-modal"
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-[1.5px] flex items-center justify-center p-4 select-none"
    >
      <div className="flex items-center justify-center">
        <PawLogoIcon className="w-16 h-16 text-white drop-shadow-[0_0_16px_rgba(217,107,8,0.65)] animate-spin" />
      </div>
    </div>
  );
};

/**
 * Branded splash loading screen shown while PetMood initializes the session on app launch.
 */
export const AppSplashScreen: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    aria-busy="true"
    data-testid="app-splash-screen"
    className="min-h-screen w-full flex flex-col items-center justify-center px-6 text-center select-none"
    style={{
      fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      background: 'linear-gradient(180deg, #FDF8F2 0%, #F7EDE4 100%)',
    }}
  >
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute w-28 h-28 rounded-full bg-[#D96B08]/15 animate-ping"
          style={{ animationDuration: '2.2s' }}
        />
        <span
          aria-hidden="true"
          className="absolute w-24 h-24 rounded-full bg-[#FFE6CC]/80 border border-[#F0DFCE]"
        />
        <div className="relative w-20 h-20 rounded-full bg-[#D96B08] text-white shadow-[0_12px_28px_rgba(217,107,8,0.32)] flex items-center justify-center">
          <PawLogoIcon className="w-11 h-11 text-white animate-spin [animation-duration:2.4s]" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-1">
        <h1 className="text-[28px] font-extrabold text-[#8A4505] tracking-tight leading-none">
          PetMood
        </h1>
        <p className="text-[13.5px] font-medium text-[#B8651B]">
          Cuidando com carinho do seu pet
        </p>
      </div>

      <div className="flex flex-col items-center gap-2.5 pt-1">
        <div className="flex items-center gap-2" aria-hidden="true">
          <span
            className="w-2.5 h-2.5 rounded-full bg-[#D96B08] animate-bounce"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full bg-[#E58A35] animate-bounce"
            style={{ animationDelay: '160ms' }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full bg-[#F2AE6B] animate-bounce"
            style={{ animationDelay: '320ms' }}
          />
        </div>
        <span className="text-[12.5px] font-semibold text-[#8A4505]/80">
          Carregando PetMood...
        </span>
      </div>
    </div>
  </div>
);
