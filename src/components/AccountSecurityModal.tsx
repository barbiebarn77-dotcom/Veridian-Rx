import React, { useId, useState } from 'react';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  evaluatePasswordStrength,
  getClientDeviceInfo,
  getStoredAutoLockMinutes,
  setStoredAutoLockMinutes,
  validateEmailFormat,
} from '../lib/authSecurityUtils';
import { StaffMember } from '../types/pharmacy';
import { updateStaffMember } from '../services/pharmacyService';

interface AccountSecurityModalProps {
  open: boolean;
  currentUser: StaffMember;
  onClose: () => void;
  onProfileUpdated?: (updated: StaffMember) => void;
}

type TabKey = 'credentials' | 'profile' | 'session' | 'permissions';

export function AccountSecurityModal({
  open,
  currentUser,
  onClose,
  onProfileUpdated,
}: AccountSecurityModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('credentials');

  // Profile editing
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password updating
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Auto lock timeout
  const [autoLockMinutes, setAutoLockMinutesState] = useState<number>(() =>
    getStoredAutoLockMinutes()
  );

  // Verification
  const [sendingVerification, setSendingVerification] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  // Status feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const pwdStrength = evaluatePasswordStrength(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const deviceInfo = getClientDeviceInfo();
  const firebaseUser = auth.currentUser;
  const isEmailVerified = firebaseUser?.emailVerified ?? false;

  const newPasswordInputId = useId();
  const confirmPasswordInputId = useId();
  const autoLockSelectId = useId();

  if (!open) return null;

  const clearMessages = () => {
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  const handleUpdateDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMessage('Display name cannot be blank.');
      return;
    }

    setSavingProfile(true);
    try {
      if (firebaseUser) {
        await updateProfile(firebaseUser, { displayName: cleanName });
      }
      await updateStaffMember(currentUser.uid, { displayName: cleanName });
      const updated: StaffMember = { ...currentUser, displayName: cleanName };
      onProfileUpdated?.(updated);
      setSuccessMessage('Staff profile name updated successfully.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to update profile name.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (!firebaseUser) {
      setErrorMessage('No active Firebase user found. Please re-login.');
      return;
    }

    if (!pwdStrength.checks.minLength) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (!pwdStrength.checks.hasUppercase || !pwdStrength.checks.hasLowercase || !pwdStrength.checks.hasNumber) {
      setErrorMessage('Password must include uppercase letters, lowercase letters, and numbers.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirm password do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await updatePassword(firebaseUser, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMessage('Account password updated securely in Firebase Authentication.');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/requires-recent-login') {
        setErrorMessage(
          'Security check: This operation is sensitive and requires a recent login. Please sign out and log back in, then try again.'
        );
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to update password.'
        );
      }
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSendPasswordReset = async () => {
    clearMessages();
    if (!currentUser.email) {
      setErrorMessage('No email address on file.');
      return;
    }

    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, currentUser.email);
      setSuccessMessage(`Password reset link sent to ${currentUser.email}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send password reset email.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleSendEmailVerification = async () => {
    clearMessages();
    if (!firebaseUser) return;

    setSendingVerification(true);
    try {
      await sendEmailVerification(firebaseUser);
      setSuccessMessage(`Verification email sent to ${firebaseUser.email}. Check your inbox.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send verification email.'
      );
    } finally {
      setSendingVerification(false);
    }
  };

  const handleAutoLockChange = (minutes: number) => {
    setAutoLockMinutesState(minutes);
    setStoredAutoLockMinutes(minutes);
    setSuccessMessage(
      minutes > 0
        ? `POS terminal will automatically lock after ${minutes} minutes of inactivity.`
        : 'Auto-lock disabled.'
    );
  };

  const handleCopyUid = () => {
    if (currentUser.uid) {
      navigator.clipboard.writeText(currentUser.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold font-display tracking-tight text-white">
                  Account &amp; Security Settings
                </h2>
                <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Secured
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {currentUser.displayName} · {currentUser.email} ({currentUser.role === 'admin' ? 'Owner / Admin' : 'Seller / Cashier'})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 sm:px-5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiveTab('credentials');
              clearMessages();
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'credentials'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Credentials &amp; Password
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              clearMessages();
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'profile'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Profile &amp; Identity
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('session');
              clearMessages();
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'session'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            Terminal &amp; POS Lock
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('permissions');
              clearMessages();
            }}
            className={`py-3 px-3 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'permissions'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Permissions Matrix
          </button>
        </div>

        {/* Global Feedback Banners */}
        <div className="px-5 pt-3">
          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {successMessage}
              </span>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                className="text-emerald-700 hover:text-emerald-950 font-bold"
              >
                ×
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                {errorMessage}
              </span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-red-700 hover:text-red-950 font-bold"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {activeTab === 'credentials' && (
            <div className="space-y-6">
              {/* Email Status Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-semibold text-slate-900">
                      Primary Account Email
                    </span>
                    {isEmailVerified ? (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Pending Verification
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-mono text-slate-800 font-medium">
                    {currentUser.email}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Used for staff authentication, audit logs, and critical batch notifications.
                  </p>
                </div>

                {!isEmailVerified && (
                  <button
                    type="button"
                    onClick={handleSendEmailVerification}
                    disabled={sendingVerification}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sendingVerification ? 'Sending...' : 'Resend Verification Link'}
                  </button>
                )}
              </div>

              {/* Password Change Form */}
              <form onSubmit={handleUpdatePassword} className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-emerald-700" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Change Account Password
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendPasswordReset}
                    disabled={sendingReset}
                    className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {sendingReset ? 'Sending reset...' : 'Forgot password? Send reset email'}
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor={newPasswordInputId} className="block text-xs font-semibold text-slate-700 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id={newPasswordInputId}
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Create strong password (min 8 characters)"
                        className="w-full pl-9 pr-10 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Password Strength Checklist */}
                  {newPassword.length > 0 && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Password Strength:</span>
                        <span className={`font-semibold ${pwdStrength.color}`}>
                          {pwdStrength.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 h-1.5">
                        <div
                          className={`rounded-full transition-colors ${
                            pwdStrength.score >= 1 ? pwdStrength.bgBarColor : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`rounded-full transition-colors ${
                            pwdStrength.score >= 2 ? pwdStrength.bgBarColor : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`rounded-full transition-colors ${
                            pwdStrength.score >= 3 ? pwdStrength.bgBarColor : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`rounded-full transition-colors ${
                            pwdStrength.score >= 4 ? pwdStrength.bgBarColor : 'bg-slate-200'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] pt-1">
                        <span
                          className={`flex items-center gap-1.5 ${
                            pwdStrength.checks.minLength ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {pwdStrength.checks.minLength ? '✓' : '•'} 8+ Characters
                        </span>
                        <span
                          className={`flex items-center gap-1.5 ${
                            pwdStrength.checks.hasUppercase && pwdStrength.checks.hasLowercase
                              ? 'text-emerald-700 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {pwdStrength.checks.hasUppercase && pwdStrength.checks.hasLowercase ? '✓' : '•'} Upper &amp; Lower Case
                        </span>
                        <span
                          className={`flex items-center gap-1.5 ${
                            pwdStrength.checks.hasNumber ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {pwdStrength.checks.hasNumber ? '✓' : '•'} At least 1 Number (0-9)
                        </span>
                        <span
                          className={`flex items-center gap-1.5 ${
                            pwdStrength.checks.hasSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {pwdStrength.checks.hasSpecial ? '✓' : '•'} Special Symbol (!@#$)
                        </span>
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor={confirmPasswordInputId} className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id={confirmPasswordInputId}
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-type new password"
                        className="w-full pl-9 pr-10 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {confirmPassword.length > 0 && (
                      <p className="text-[11px] mt-1 font-medium">
                        {passwordsMatch ? (
                          <span className="text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Passwords match
                          </span>
                        ) : (
                          <span className="text-red-600 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Passwords do not match
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={updatingPassword || !passwordsMatch || !pwdStrength.checks.minLength}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {updatingPassword ? 'Saving Password...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Identity Details */}
              <form onSubmit={handleUpdateDisplayName} className="p-4 rounded-xl bg-white border border-slate-200 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-700" />
                  Staff Profile Details
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Maria Santos, RPh"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    This name appears on POS sales receipts, dispensing records, and audit logs.
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile || displayName.trim() === currentUser.displayName}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </button>
                </div>
              </form>

              {/* Account Metadata Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                  System Security Metadata
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Assigned Role:</span>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {currentUser.role === 'admin' ? 'Owner / Pharmacist Administrator' : 'Staff Dispenser / Cashier'}
                    </p>
                  </div>

                  <div>
                    <span className="text-slate-500">Staff Account ID (UID):</span>
                    <div className="flex items-center gap-1.5 font-mono text-slate-800 mt-0.5">
                      <span className="truncate max-w-[170px]">{currentUser.uid}</span>
                      <button
                        type="button"
                        onClick={handleCopyUid}
                        className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                        title="Copy UID"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {copiedUid && <span className="text-[10px] text-emerald-700">Copied!</span>}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-500">Account Created:</span>
                    <p className="font-medium text-slate-800 mt-0.5">
                      {typeof currentUser.createdAt === 'string' && currentUser.createdAt
                        ? currentUser.createdAt
                        : 'Standard Account Registration'}
                    </p>
                  </div>

                  <div>
                    <span className="text-slate-500">Security Clearance:</span>
                    <p className="font-semibold text-emerald-800 mt-0.5">
                      {currentUser.role === 'admin' ? 'Level 2 · Full Inventory & Staff Management' : 'Level 1 · POS Dispensary Access'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'session' && (
            <div className="space-y-6">
              {/* Auto-Lock Settings */}
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    POS Counter Screen Lock
                  </h3>
                </div>
                <p className="text-xs text-slate-600">
                  Prevent unauthorized sales transactions when leaving the pharmacy dispensary counter unattended.
                </p>

                <div className="pt-2">
                  <label htmlFor={autoLockSelectId} className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Auto-Lock Inactivity Timer
                  </label>
                  <select
                    id={autoLockSelectId}
                    value={autoLockMinutes}
                    onChange={(e) => handleAutoLockChange(Number(e.target.value))}
                    className="w-full sm:w-64 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    <option value={15}>15 Minutes Inactivity</option>
                    <option value={30}>30 Minutes (Recommended)</option>
                    <option value={60}>60 Minutes Inactivity</option>
                    <option value={0}>Disabled / Manual Lock Only</option>
                  </select>
                </div>
              </div>

              {/* Current Session Device Info */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-slate-700" />
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                    Current Device &amp; Connection
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Browser &amp; Engine:</span>
                    <p className="font-semibold text-slate-900 mt-0.5">{deviceInfo.browser}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Operating System:</span>
                    <p className="font-semibold text-slate-900 mt-0.5">{deviceInfo.os}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Terminal Resolution:</span>
                    <p className="font-mono text-slate-800 mt-0.5">{deviceInfo.screenResolution}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Encrypted Protocol:</span>
                    <p className="font-medium text-emerald-800 mt-0.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {deviceInfo.ipPlaceholder}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'permissions' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
                <p className="font-semibold text-slate-900">
                  Role-Based Access Control (RBAC) Policies
                </p>
                <p className="text-slate-600">
                  Your current account is assigned to the{' '}
                  <span className="font-semibold text-emerald-800">
                    {currentUser.role === 'admin' ? 'Administrator' : 'Seller'}
                  </span>{' '}
                  group. Privileges are enforced by Firestore Security Rules.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden text-xs">
                <div className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-semibold text-slate-900">POS Checkout &amp; Prescription Dispensing</p>
                    <p className="text-slate-500 text-[11px]">Process customer orders, calculate banig/box pricing, and issue sales receipts.</p>
                  </div>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ Allowed
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-semibold text-slate-900">12-Month Batch Expiry Tracker</p>
                    <p className="text-slate-500 text-[11px]">Monitor critical batches expiring within 14, 30, and 90 days.</p>
                  </div>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ Allowed
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-semibold text-slate-900">Add &amp; Modify Medication Batches</p>
                    <p className="text-slate-500 text-[11px]">Update stock counts, packaging banig ratios, retail pricing, and packaging photos.</p>
                  </div>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded border ${
                      currentUser.role === 'admin'
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-slate-500 bg-slate-100 border-slate-200'
                    }`}
                  >
                    {currentUser.role === 'admin' ? '✓ Admin Only' : 'Locked'}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-semibold text-slate-900">Void Sales &amp; Restore Inventory</p>
                    <p className="text-slate-500 text-[11px]">Cancel finalized POS transactions and return dispensed stock back to shelf.</p>
                  </div>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded border ${
                      currentUser.role === 'admin'
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-slate-500 bg-slate-100 border-slate-200'
                    }`}
                  >
                    {currentUser.role === 'admin' ? '✓ Admin Only' : 'Locked'}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-semibold text-slate-900">Staff Invitations &amp; Access Revocation</p>
                    <p className="text-slate-500 text-[11px]">Authorize new dispensary employees and suspend existing accounts.</p>
                  </div>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded border ${
                      currentUser.role === 'admin'
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-slate-500 bg-slate-100 border-slate-200'
                    }`}
                  >
                    {currentUser.role === 'admin' ? '✓ Admin Only' : 'Locked'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Protected by Firebase Authentication &amp; Firestore Fortress Rules
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
          >
            Close Settings
          </button>
        </div>
      </div>
    </div>
  );
}
