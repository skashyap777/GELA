import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";
import { AvatarSelector } from "./AvatarSelector";

interface AuthFlowProps {
  onLogin: (userData: { userId: Id<"users">; username: string; displayName: string; avatar: string; isSuperAdmin?: boolean }) => void;
  onBack: () => void;
}

type AuthMode = "choose" | "login" | "register";

export function AuthFlow({ onLogin, onBack }: AuthFlowProps) {
  const [mode, setMode] = useState<AuthMode>("choose");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState("boy1");
  const [isLoading, setIsLoading] = useState(false);

  const checkUsername = useQuery(api.users.checkUsername, 
    username.length >= 3 ? { username } : "skip"
  );
  const createUser = useMutation(api.users.createUser);
  const loginUser = useMutation(api.users.loginUser);

  const handleLogin = async () => {
    if (!username.trim()) {
      toast.error("Please enter your username");
      return;
    }

    setIsLoading(true);
    try {
      const result = await loginUser({ username: username.trim() });
      toast.success("Welcome back to the adda! ☕");
      onLogin(result);
    } catch (error) {
      toast.error("Username not found. Want to create a new account?");
      setMode("register");
      setDisplayName(username);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!username.trim() || !displayName.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    if (username.length < 3) {
      toast.error("Username must be at least 3 characters");
      return;
    }

    setIsLoading(true);
    try {
      const result = await createUser({ 
        username: username.trim(), 
        displayName: displayName.trim(),
        avatar: selectedAvatar
      });
      toast.success("Welcome to GELA! Your adda awaits 🌃");
      onLogin(result);
    } catch (error) {
      toast.error("Username already taken. Try another one!");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>
      
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Glass Card */}
        <div className="bg-black/40 backdrop-blur-xl border border-cyan-400/30 rounded-2xl p-8 shadow-2xl">
          <AnimatePresence mode="wait">
            {mode === "choose" && (
              <motion.div
                key="choose"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="text-center"
              >
                <h2 className="text-3xl font-bold text-cyan-400 mb-6 font-orbitron">
                  Join the Adda
                </h2>
                <p className="text-gray-300 mb-8">
                  Choose your path to enter GELA
                </p>
                
                <div className="space-y-4">
                  <button
                    onClick={() => setMode("login")}
                    className="w-full py-3 px-6 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/50 text-cyan-300 rounded-lg hover:from-cyan-500/30 hover:to-blue-500/30 transition-all duration-300 font-rajdhani text-lg"
                  >
                    Existing Member ☕
                  </button>
                  
                  <button
                    onClick={() => setMode("register")}
                    className="w-full py-3 px-6 bg-gradient-to-r from-magenta-500/20 to-purple-500/20 border border-magenta-400/50 text-magenta-300 rounded-lg hover:from-magenta-500/30 hover:to-purple-500/30 transition-all duration-300 font-rajdhani text-lg"
                  >
                    New to GELA 🌃
                  </button>
                </div>
              </motion.div>
            )}

            {mode === "login" && (
              <motion.div
                key="login"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
              >
                <h2 className="text-2xl font-bold text-cyan-400 mb-2 font-orbitron">
                  Welcome Back
                </h2>
                <p className="text-gray-400 mb-6">to the adda ☕</p>
                
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                    className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors"
                    disabled={isLoading}
                  />
                  
                  <button
                    onClick={handleLogin}
                    disabled={isLoading || !username.trim()}
                    className="w-full py-3 px-6 bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-bold rounded-lg hover:from-cyan-400 hover:to-blue-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? "Entering..." : "Login & Join Adda"}
                  </button>
                </div>
              </motion.div>
            )}

            {mode === "register" && (
              <motion.div
                key="register"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
              >
                <h2 className="text-2xl font-bold text-magenta-400 mb-2 font-orbitron">
                  Create Identity
                </h2>
                <p className="text-gray-400 mb-6">Join the GELA community 🌃</p>
                
                <div className="space-y-4">
                  <AvatarSelector 
                    selectedAvatar={selectedAvatar}
                    onSelect={setSelectedAvatar}
                  />
                  
                  <input
                    type="text"
                    placeholder="Display name (public)"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-4 py-3 bg-black/50 border border-magenta-400/30 rounded-lg text-white placeholder-gray-500 focus:border-magenta-400 focus:outline-none transition-colors"
                    disabled={isLoading}
                  />
                  
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Unique username (login key)"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleRegister()}
                      className="w-full px-4 py-3 bg-black/50 border border-magenta-400/30 rounded-lg text-white placeholder-gray-500 focus:border-magenta-400 focus:outline-none transition-colors"
                      disabled={isLoading}
                    />
                    {username.length >= 3 && checkUsername && (
                      <div className="absolute right-3 top-3">
                        {checkUsername.available ? (
                          <span className="text-green-400 text-sm">✓ Available</span>
                        ) : (
                          <span className="text-red-400 text-sm">✗ Taken</span>
                        )}
                      </div>
                    )}
                  </div>
                  
                  {/* Warning Box */}
                  <div className="bg-orange-500/10 border border-orange-400/30 rounded-lg p-4">
                    <div className="flex items-start space-x-2">
                      <span className="text-orange-400 text-xl">⚠️</span>
                      <div className="text-sm text-orange-300">
                        <p className="font-semibold mb-1">Important:</p>
                        <ul className="space-y-1 text-xs">
                          <li>• Do not share your username</li>
                          <li>• Lost username = lost account</li>
                          <li>• No password or recovery system</li>
                          <li>• Account auto-deletes after 15 days inactive</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                  
                  <button
                    onClick={handleRegister}
                    disabled={isLoading || !username.trim() || !displayName.trim() || (checkUsername && !checkUsername.available)}
                    className="w-full py-3 px-6 bg-gradient-to-r from-magenta-500 to-purple-500 text-black font-bold rounded-lg hover:from-magenta-400 hover:to-purple-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? "Creating..." : "Create My Adda Account"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Back Button */}
          <div className="mt-6 text-center">
            <button
              onClick={mode === "choose" ? onBack : () => setMode("choose")}
              className="text-gray-400 hover:text-white transition-colors text-sm"
            >
              ← {mode === "choose" ? "Back to splash" : "Back to options"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
