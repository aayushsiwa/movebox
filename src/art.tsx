import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";

export const Back = ({ to = "/" }) => (
  <Link className="back noprint" to={to} aria-label="Back">
    <ChevronLeft />
  </Link>
);

export const Fab = ({ box = "loose" }) => (
  <Link className="fab noprint" to={`/add/${box}`} aria-label="Add item">
    +
  </Link>
);

export function PackingBox() {
  const still = useReducedMotion();
  const drop = (delay: number) => ({
    initial: still ? (false as const) : { y: -130, opacity: 0 },
    animate: { y: 0, opacity: [0, 1, 1] },
    transition: { delay, type: "spring" as const, bounce: 0.35, duration: 0.8 },
  });
  const out = {
    initial: { opacity: 1 },
    animate: { opacity: 0 },
    transition: { delay: still ? 0 : 1.7, duration: still ? 0 : 0.3 },
  };
  const shut = {
    initial: still ? (false as const) : { opacity: 0 },
    animate: { opacity: 1 },
    transition: { delay: 1.7, duration: 0.35 },
  };
  return (
    <svg className="art" viewBox="0 0 300 340" aria-hidden>
      <ellipse cx="150" cy="306" rx="128" ry="26" opacity=".1" />
      <path d="M150 130L250 180L150 230L50 180Z" fill="#8B6A43" />
      <motion.g {...out}>
        <path d="M50 180L150 130L112 82L14 132Z" fill="#E6C99C" />
        <path d="M150 130L250 180L286 132L188 82Z" fill="#E0C293" />
        <motion.g {...drop(0.2)}>
          <g transform="rotate(-12 115 170)">
            <path d="M95 135h38v58H95z" fill="#0F6E56" />
            <path d="M101 135h4v58h-4z" fill="#5ACDAA" />
          </g>
        </motion.g>
        <motion.g {...drop(0.5)}>
          <path
            d="M160 140h34v34a10 10 0 01-10 10h-14a10 10 0 01-10-10z"
            fill="#E0705A"
          />
          <path
            d="M194 148c16 0 16 22 0 22"
            stroke="#E0705A"
            strokeWidth="6"
            fill="none"
          />
        </motion.g>
        <motion.g {...drop(0.8)}>
          <path d="M134 168h32l-5 28h-22z" fill="#B45F3C" />
          <path
            d="M150 168c-28-6-28-32-28-32s27 2 28 32c2-34 27-40 27-40s3 36-27 40z"
            fill="#3E9B6E"
          />
        </motion.g>
      </motion.g>
      <path d="M50 180L150 230V320L50 270Z" fill="#D7B483" />
      <path d="M150 230L250 180V270L150 320Z" fill="#BF9764" />
      <motion.g {...out}>
        <path d="M50 180L150 230L116 262L16 212Z" fill="#E6C99C" />
        <path d="M150 230L250 180L284 212L184 262Z" fill="#EBD3AC" />
      </motion.g>
      <motion.g {...shut}>
        <path d="M150 130L250 180L150 230L50 180Z" fill="#EBD3AC" />
      </motion.g>
      <motion.path
        d="M100 162.5L200 212.5V244"
        fill="none"
        stroke="#F2C14E"
        strokeWidth="22"
        initial={still ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay: 2, duration: 0.6 }}
      />
      <g transform="matrix(1 -.5 0 1 172 258)">
        <rect width="56" height="34" rx="4" fill="#fff" />
        <path
          d="M6 6h9v9H6zM18 6h4v4h-4zM6 18h4v4H6zM15 18h9v9h-9zM30 9h20v4H30zM30 18h14v3H30z"
          fill="#1C2321"
        />
      </g>
    </svg>
  );
}
