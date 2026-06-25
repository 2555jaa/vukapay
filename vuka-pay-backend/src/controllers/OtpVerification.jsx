import React, { useState, useRef, useEffect } from 'react';

const OtpVerification = ({ onVerify, onResend }) => {
  const [otp, setOtp] = useState(['', '', '', '']);
  const inputRefs = useRef([]);
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (countdown <= 0) return;

    const timerId = setInterval(() => {
      setCountdown((prevCountdown) => prevCountdown - 1);
    }, 1000);

    return () => clearInterval(timerId);
  }, [countdown]);

  const handleResendClick = () => {
    setCountdown(60); // Reset timer
    if (onResend) {
      onResend();
    }
  };

  const handleChange = (value, index) => {
    if (isNaN(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);

    // Auto-focus next
    if (value && index < 3) {
      inputRefs.current[index + 1].focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1].focus();
    }
  };

  return (
    <div className="flex flex-col items-center space-y-6 p-6">
      <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Verify OTP</h2>
      <div className="flex gap-4">
        {otp.map((data, index) => (
          <input
            key={index}
            type="text"
            maxLength="1"
            ref={(el) => (inputRefs.current[index] = el)}
            value={data}
            onChange={(e) => handleChange(e.target.value, index)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className="w-14 h-16 text-center text-2xl font-black rounded-xl
                       bg-slate-50 dark:bg-slate-900 
                       text-blue-600 dark:text-blue-400
                       border-2 border-transparent focus:border-blue-500
                       /* Soft Neumorphic Embossed Effect */
                       shadow-[inset_4px_4px_8px_#b8b9be,inset_-4px_-4px_8px_#ffffff]
                       dark:shadow-[inset_4px_4px_8px_#0e1117,inset_-4px_-4px_8px_#232936]
                       transition-all outline-none"
          />
        ))}
      </div>
      <button 
        onClick={() => onVerify(otp.join(''))}
        className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-lg transition-transform active:scale-95"
      >
        Verify Code
      </button>
      <div className="text-sm text-center text-slate-600 dark:text-slate-400">
        {countdown > 0 ? (
          <span>
            Didn't receive the code? Resend in <span className="font-bold">{countdown}s</span>
          </span>
        ) : (
          <button
            onClick={handleResendClick}
            className="font-medium text-blue-600 hover:text-blue-500 dark:hover:text-blue-400"
          >
            Resend Code
          </button>
        )}
      </div>
    </div>
  );
};

export default OtpVerification;