// src/components/ui/AnimatedCard.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { cardHover } from '../../utils/animations';

interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  hoverEffect?: boolean;
}

const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  className = '',
  hoverEffect = true
}) => {
  return (
    <motion.div
      className={`rounded-xl bg-black/30 backdrop-blur-sm border border-cyan-500/30 p-6 shadow-lg ${className}`}
      variants={hoverEffect ? cardHover : {}}
      whileHover={hoverEffect ? "hover" : undefined}
    >
      {children}
    </motion.div>
  );
};

export default AnimatedCard;