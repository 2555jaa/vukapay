import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const WelcomeDepositModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const hasSeenPopup = localStorage.getItem('vuka_onboarding_shown');
    if (!hasSeenPopup) {
      setIsOpen(true);
    }
  }, []);

  const handleClose = (shouldRedirect) => {
    localStorage.setItem('vuka_onboarding_shown', 'true');
    setIsOpen(false);
    if (shouldRedirect) {
      navigate('/deposit');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-2xl max-w-sm w-full mx-4 text-center border border-slate-200 dark:border-slate-800">
        <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl">🎉</span>
        </div>
        <h3 className="text-2xl font-bold mb-2 text-slate-900 dark:text-white">Welcome to Vuka Pay!</h3>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          Your account is ready! Ready to make your first deposit and get started?
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => handleClose(true)}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors"
          >
            Deposit Now
          </button>
          <button
            onClick={() => handleClose(false)}
            className="w-full py-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-medium transition-colors"
          >
            Deposit Later
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomeDepositModal;