// pages/index.tsx
'use client';

import { useState, useEffect } from 'react';
import React from 'react';
import { motion, useInView } from 'framer-motion';
import { FaFacebook, FaInstagram, FaTelegram, FaLinkedin, FaGithub, FaBars } from 'react-icons/fa';
import { 
  SiPhp, SiLaravel, SiJavascript, SiReact, SiTypescript, 
  SiSpringboot, SiPostgresql, SiVuedotjs, SiNextdotjs, SiTailwindcss,
  SiGit, SiGithub, SiNodedotjs, SiPython, SiSharp, SiHtml5, SiCss3
} from 'react-icons/si';
import { FaCoffee } from 'react-icons/fa';
import Image from 'next/image';
import AnimatedBackground from '@/components/AnimatedBackground';

const splashVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 1 } },
};

const sectionVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
  exit: { opacity: 0, y: -30, transition: { duration: 0.5 } },
};

const skillIcons = [
  { name: 'PHP', icon: <SiPhp />, color: 'text-blue-600' },
  { name: 'Laravel', icon: <SiLaravel />, color: 'text-red-500' },
  { name: 'JavaScript', icon: <SiJavascript />, color: 'text-yellow-400' },
  { name: 'React', icon: <SiReact />, color: 'text-cyan-400' },
  { name: 'TypeScript', icon: <SiTypescript />, color: 'text-blue-700' },
  { name: 'Spring Boot', icon: <SiSpringboot />, color: 'text-green-500' },
  { name: 'SQL', icon: <SiPostgresql />, color: 'text-blue-800' },
  { name: 'Vue', icon: <SiVuedotjs />, color: 'text-green-400' },
  { name: 'Next.js', icon: <SiNextdotjs />, color: 'text-gray-200' },
  { name: 'Tailwind CSS', icon: <SiTailwindcss />, color: 'text-teal-400' },
  { name: 'Java', icon: <FaCoffee />, color: 'text-red-600' },
  { name: 'Git', icon: <SiGit />, color: 'text-orange-400' },
  { name: 'GitHub', icon: <SiGithub />, color: 'text-gray-300' },
  { name: 'Node.js', icon: <SiNodedotjs />, color: 'text-green-500' },
  { name: 'Python', icon: <SiPython />, color: 'text-yellow-600' },
  { name: 'C#', icon: <SiSharp />, color: 'text-purple-500' },
  { name: 'HTML', icon: <SiHtml5 />, color: 'text-orange-500' },
  { name: 'CSS', icon: <SiCss3 />, color: 'text-blue-500' },
];

export default function Home() {
  const [showSplash, setShowSplash] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {showSplash ? (
        <motion.div
          className="fixed inset-0 flex items-center justify-center bg-black z-50"
          variants={splashVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <div className="relative w-full h-full min-h-screen">
            <Image
              src="/angkorwat.gif"
              alt="Angkor Wat Animation"
              fill
              className="object-cover animate-pulse"
              priority
            />
          </div>
        </motion.div>
      ) : (
        <main className="min-h-screen bg-black relative z-0">
          <AnimatedBackground />
          <nav className="fixed top-0 left-0 right-0 bg-gradient-to-b from-black/90 to-transparent backdrop-blur-lg z-40 shadow-lg">
            <div className="container mx-auto px-4 py-4 flex items-center justify-between">
              <motion.div 
                className="text-2xl font-bold text-cyan-400 drop-shadow-glow-cyan"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
              >
                KHENG CHETRA
              </motion.div>
              
              {/* Hamburger Icon for Mobile */}
              <button 
                className="sm:hidden text-white text-2xl"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <FaBars />
              </button>

              {/* Navbar Links - Hidden on mobile, visible on larger screens */}
              <div className="hidden sm:flex items-center space-x-8">
                {['hero', 'about', 'skills', 'education', 'contact'].map((section) => (
                  <motion.a
                    key={section}
                    href={`#${section}`}
                    className="relative text-lg text-white hover:text-cyan-400 transition-colors duration-300"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    {section.charAt(0).toUpperCase() + section.slice(1)}
                    <motion.span
                      className="absolute left-0 bottom-0 h-0.5 w-full bg-cyan-400"
                      initial={{ scaleX: 0 }}
                      whileHover={{ scaleX: 1 }}
                      transition={{ duration: 0.3 }}
                    />
                  </motion.a>
                ))}
              </div>
            </div>

            {/* Mobile Menu - Shown only when toggled */}
            {isMobileMenuOpen && (
              <motion.div 
                className="sm:hidden bg-gradient-to-b from-black/95 to-gray-900/95 backdrop-blur-lg flex flex-col items-center py-4 space-y-2"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                {['hero', 'about', 'skills', 'education', 'contact'].map((section) => (
                  <motion.a
                    key={section}
                    href={`#${section}`}
                    className="text-lg text-white hover:text-cyan-400 py-2 transition-colors duration-300"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {section.charAt(0).toUpperCase() + section.slice(1)}
                  </motion.a>
                ))}
              </motion.div>
            )}
          </nav>

          <Section id="hero">
            <div className="text-center py-20 flex flex-col items-center justify-center">
              <div className="relative group mb-6">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-400 via-pink-400 to-purple-500 blur-lg opacity-70 group-hover:scale-110 group-hover:opacity-90 transition-all duration-500" style={{ zIndex: 1 }} />
                <div className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 rounded-full overflow-hidden border-4 border-white shadow-xl z-10">
                  <Image
                    src="/Gemini_Generated_Image_kgr0jckgr0jckgr0.png"
                    alt="Profile Image"
                    fill
                    className="object-cover"
                    priority
                  />
                </div>
              </div>
              <motion.h1
                className="text-4xl sm:text-5xl font-bold drop-shadow-glow-cyan relative"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1 }}
              >
                <motion.span
                  className="bg-gradient-to-r from-cyan-400 via-pink-400 to-purple-500 bg-[length:200%_100%] bg-clip-text text-transparent animate-shimmer"
                  initial={{ backgroundPosition: '200% 0%' }}
                  animate={{ backgroundPosition: ['200% 0%', '-200% 0%'] }}
                  transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
                  style={{ display: 'inline-block' }}
                >
                  KHENG CHETRA
                </motion.span>
              </motion.h1>
              <p className="text-xl sm:text-2xl mt-4 text-pink-400 drop-shadow-glow-pink">i'm a web developer</p>
            </div>
          </Section>

          <Section id="about">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-cyan-400 drop-shadow-glow-cyan">About Me</h2>
            <p className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto">
              I am a passionate web developer from Cambodia with experience in building modern web applications. 
              I specialize in creating beautiful, responsive, and functional websites using cutting-edge technologies.
            </p>
          </Section>

          <Section id="skills">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-cyan-400 drop-shadow-glow-cyan">Skills</h2>
            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6 max-w-5xl mx-auto">
              {skillIcons.map((skill) => (
                <motion.li 
                  key={skill.name}
                  className="flex flex-col items-center bg-gray-800/50 p-4 sm:p-6 rounded-lg"
                  whileHover={{ 
                    scale: 1.1, 
                    boxShadow: '0 0 20px rgba(0,255,255,0.3)',
                    transition: { duration: 0.3 }
                  }}
                >
                  <span className={`text-3xl sm:text-4xl ${skill.color} mb-2`}>{skill.icon}</span>
                  <span className="text-xs sm:text-sm text-white font-medium">{skill.name}</span>
                </motion.li>
              ))}
            </ul>
          </Section>

          <Section id="education">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-cyan-400 drop-shadow-glow-cyan">Education</h2>
            <p className="text-base sm:text-lg max-w-2xl mx-auto">
              Studied at Royal University of Phnom Penh, Cambodia.
            </p>
          </Section>

          <Section id="contact">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-cyan-400 drop-shadow-glow-cyan">Contact</h2>
            <div className="flex flex-col items-center space-y-4">
              <div className="flex justify-center space-x-4 sm:space-x-6">
                <SocialIcon href="https://facebook.com/Belly.Kheng.Chetra" icon={<FaFacebook />} color="text-blue-500 drop-shadow-glow-blue" />
                <SocialIcon href="https://www.instagram.com/belly_khengchetra?igsh=MThmMjk4ZWY0MDh5cA%3D%3D&utm_source=qr" icon={<FaInstagram />} color="text-pink-500 drop-shadow-glow-pink" />
                <SocialIcon href="https://t.me/chetrathereal" icon={<FaTelegram />} color="text-cyan-400 drop-shadow-glow-cyan" />
                <SocialIcon href="https://www.linkedin.com/in/kheng-chetra-05957b365/" icon={<FaLinkedin />} color="text-blue-700 drop-shadow-glow-blue" />
                <SocialIcon href="https://github.com/khengchetra" icon={<FaGithub />} color="text-gray-300 drop-shadow-glow-gray" />
              </div>
              <div className="flex flex-col items-center space-y-2">
                <div className="flex items-center text-base sm:text-lg text-white bg-gray-800/60 px-4 py-2 rounded-lg shadow-md">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 sm:h-6 w-5 sm:w-6 text-cyan-400 mr-2"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 5a2 2 0 012-2h2.28a2 2 0 011.7 1.06l1.1 2.21a2 2 0 01-.45 2.45l-.7.7a16.06 16.06 0 006.36 6.36l.7-.7a2 2 0 012.45-.45l2.21 1.1A2 2 0 0121 18.72V21a2 2 0 01-2 2h-1C9.163 23 1 14.837 1 5V4a2 2 0 012-2z"
                    />
                  </svg>
                  <a
                    href="tel:+85577292269"
                    className="font-semibold hover:text-cyan-400 transition-colors"
                  >
                    +855 77 29 22 69
                  </a>
                </div>
                <div className="flex items-center text-base sm:text-lg text-white bg-gray-800/60 px-4 py-2 rounded-lg shadow-md">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 sm:h-6 w-5 sm:w-6 text-pink-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12H8m8 0a4 4 0 10-8 0 4 4 0 008 0zm-8 0V8a4 4 0 018 0v4" /></svg>
                  <a href="mailto:kheng.chetra.belly@gmail.com" className="font-semibold underline hover:text-pink-400 transition-colors">kheng.chetra.belly@gmail.com</a>
                </div>
              </div>
            </div>
          </Section>
        </main>
      )}
    </>
  );
}

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLElement | null>(null);
  const isInView = useInView(ref, { once: false, margin: '-100px' });

  return (
    <motion.section
      ref={ref}
      id={id}
      className="container mx-auto px-4 py-16 z-0"
      variants={sectionVariants}
      initial="hidden"
      animate={isInView ? 'visible' : 'exit'}
      aria-hidden={!isInView}
    >
      {children}
    </motion.section>
  );
}

function SocialIcon({ href, icon, color }: { href: string; icon: React.ReactNode; color: string }) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-4xl ${color}`}
      whileHover={{ scale: 1.2, rotate: 5 }}
      transition={{ type: 'spring', stiffness: 300 }}
    >
      {icon}
    </motion.a>
  );
}