import { motion } from "framer-motion";

interface SplashScreenProps {
  onEnterAdda: () => void;
}

export function SplashScreen({ onEnterAdda }: SplashScreenProps) {
  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      {/* Cyberpunk Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-purple-900/50 via-blue-900/30 to-black">
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2300FFFF' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='1'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
        }}></div>
      </div>

      {/* Neon Grid Lines */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent transform -skew-y-12"></div>
        <div className="absolute inset-0 bg-gradient-to-l from-transparent via-magenta-500/20 to-transparent transform skew-y-12"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 text-center px-6">
        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="mb-8"
        >
          <h1 className="text-8xl md:text-9xl font-bold bg-gradient-to-r from-cyan-400 via-magenta-400 to-cyan-400 bg-clip-text text-transparent font-orbitron tracking-wider">
            Godhuli
          </h1>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "100%" }}
            transition={{ duration: 1.5, delay: 0.5 }}
            className="h-1 bg-gradient-to-r from-cyan-400 to-magenta-400 mx-auto mt-4 rounded-full"
          />
        </motion.div>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.8 }}
          className="text-xl md:text-2xl text-cyan-300 mb-4 font-rajdhani tracking-wide"
        >
          Godhulir Adda · Evening hangouts in Guwahati
        </motion.p>

        {/* Chai Stall Description */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.2 }}
          className="text-orange-300 mb-12 text-lg font-light max-w-md mx-auto"
        >
          Because every Guwahati evening deserves an adda.
        </motion.p>

        {/* CTA Button */}
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 1.5 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onEnterAdda}
          className="group relative px-12 py-4 text-xl font-bold text-black bg-gradient-to-r from-cyan-400 to-magenta-400 rounded-full overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-cyan-400/50"
        >
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-magenta-400 to-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            animate={{ 
              background: [
                "linear-gradient(45deg, #00FFFF, #FF00FF)",
                "linear-gradient(45deg, #FF00FF, #00FFFF)",
                "linear-gradient(45deg, #00FFFF, #FF00FF)"
              ]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span className="relative z-10 font-rajdhani tracking-wider">
            AJI KOT ADDA?
          </span>
        </motion.button>

        {/* Floating Elements */}
        <div className="absolute top-20 left-10 w-2 h-2 bg-cyan-400 rounded-full animate-pulse"></div>
        <div className="absolute top-40 right-20 w-1 h-1 bg-magenta-400 rounded-full animate-ping"></div>
        <div className="absolute bottom-32 left-20 w-3 h-3 bg-orange-400 rounded-full animate-bounce"></div>
      </div>

      {/* Bottom Glow */}
      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-96 h-32 bg-gradient-to-t from-cyan-400/20 to-transparent blur-3xl"></div>
    </div>
  );
}
