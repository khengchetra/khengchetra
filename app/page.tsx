'use client';

import { useEffect, useRef, useState } from 'react';
import React from 'react';
import dynamic from 'next/dynamic';
import { motion, useInView, AnimatePresence, type Variants } from 'framer-motion';
import {
  FaFacebook, FaInstagram, FaTelegram, FaLinkedin, FaGithub, FaBars, FaTimes, FaChevronDown, FaPhone, FaEnvelope,
} from 'react-icons/fa';
import {
  SiPhp, SiLaravel, SiJavascript, SiReact, SiTypescript,
  SiSpringboot, SiPostgresql, SiVuedotjs, SiNextdotjs, SiTailwindcss,
  SiGit, SiGithub, SiNodedotjs, SiPython, SiSharp, SiHtml5, SiCss3,
} from 'react-icons/si';
import { FaCoffee } from 'react-icons/fa';
import Image from 'next/image';
import AnimatedBackground from '@/components/AnimatedBackground';
import TiltCard from '@/components/TiltCard';
import { SoundToggle, useSound } from '@/components/SoundManager';

const Robot3D = dynamic(() => import('@/components/Robot3D'), {
  ssr: false,
  loading: () => null,
});

const NAV_SECTIONS = ['hero', 'about', 'skills', 'education', 'contact'] as const;

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const containerVariants: Variants = {
  hidden: { opacity: 0, y: 50 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: EASE_OUT, staggerChildren: 0.08 },
  },
  exit: { opacity: 0, y: -30, transition: { duration: 0.4 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.3 } },
};

const skillIcons = [
  { name: 'PHP', icon: <SiPhp />, color: 'text-blue-400' },
  { name: 'Laravel', icon: <SiLaravel />, color: 'text-red-400' },
  { name: 'JavaScript', icon: <SiJavascript />, color: 'text-yellow-400' },
  { name: 'React', icon: <SiReact />, color: 'text-cyan-400' },
  { name: 'TypeScript', icon: <SiTypescript />, color: 'text-blue-400' },
  { name: 'Spring Boot', icon: <SiSpringboot />, color: 'text-green-400' },
  { name: 'SQL', icon: <SiPostgresql />, color: 'text-sky-400' },
  { name: 'Vue', icon: <SiVuedotjs />, color: 'text-green-400' },
  { name: 'Next.js', icon: <SiNextdotjs />, color: 'text-gray-200' },
  { name: 'Tailwind CSS', icon: <SiTailwindcss />, color: 'text-teal-400' },
  { name: 'Java', icon: <FaCoffee />, color: 'text-red-400' },
  { name: 'Git', icon: <SiGit />, color: 'text-orange-400' },
  { name: 'GitHub', icon: <SiGithub />, color: 'text-gray-300' },
  { name: 'Node.js', icon: <SiNodedotjs />, color: 'text-green-400' },
  { name: 'Python', icon: <SiPython />, color: 'text-yellow-400' },
  { name: 'C#', icon: <SiSharp />, color: 'text-purple-400' },
  { name: 'HTML', icon: <SiHtml5 />, color: 'text-orange-400' },
  { name: 'CSS', icon: <SiCss3 />, color: 'text-blue-400' },
];

const FEATURED_SKILLS = new Set(['React', 'Next.js', 'TypeScript', 'Node.js']);

export default function Home() {
  const [showSplash, setShowSplash] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const activeSection = useActiveSection(NAV_SECTIONS);
  const { playWhoosh } = useSound();

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  // A soft whoosh as the flying robot "arrives" at each new section.
  const isFirstSection = useRef(true);
  useEffect(() => {
    if (isFirstSection.current) {
      isFirstSection.current = false;
      return;
    }
    playWhoosh();
  }, [activeSection, playWhoosh]);

  return (
    <>
      <AnimatePresence>{showSplash && <SplashScreen />}</AnimatePresence>

      <main className="min-h-screen bg-[#030305] relative z-0">
        <AnimatedBackground />
        <Robot3D />

        <Navbar
          active={activeSection}
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
        />
        <SoundToggle />

        <Section id="hero" className="min-h-screen flex items-center pt-28 sm:pt-32 pb-16">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto w-full">
            <motion.div variants={itemVariants} className="relative mb-6">
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-400 via-pink-400 to-purple-500 blur-lg opacity-70" />
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-white/20 shadow-xl">
                <Image
                  src="/profilenew.png"
                  alt="Profile Image"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
            </motion.div>

            <motion.h1
              variants={itemVariants}
              className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight"
            >
              <motion.span
                className="text-gradient bg-[length:200%_100%] inline-block"
                initial={{ backgroundPosition: '200% 0%' }}
                animate={{ backgroundPosition: ['200% 0%', '-200% 0%'] }}
                transition={{ repeat: Infinity, duration: 4, ease: 'linear' }}
              >
                KHENG CHETRA
              </motion.span>
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="text-lg sm:text-2xl mt-3 text-pink-300 drop-shadow-glow-pink"
            >
              i&apos;m a web developer
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-wrap gap-4 justify-center mt-8">
              <SoundAwareLink
                href="#skills"
                className="px-6 py-3 rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 text-black font-semibold text-sm sm:text-base shadow-[0_0_30px_-6px_rgba(34,211,238,0.7)] hover:shadow-[0_0_40px_-4px_rgba(34,211,238,0.9)] transition-shadow"
              >
                See my work
              </SoundAwareLink>
              <SoundAwareLink
                href="#contact"
                className="px-6 py-3 rounded-full glass-panel glass-panel-hover font-semibold text-sm sm:text-base"
              >
                Get in touch
              </SoundAwareLink>
            </motion.div>
          </div>

          <motion.a
            href="#about"
            variants={itemVariants}
            className="hidden sm:flex absolute bottom-8 left-1/2 -translate-x-1/2 flex-col items-center gap-2 text-white/50 hover:text-cyan-300 transition-colors"
            aria-label="Scroll to About section"
          >
            <span className="text-xs tracking-widest uppercase">Scroll</span>
            <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>
              <FaChevronDown />
            </motion.span>
          </motion.a>
        </Section>

        <Section id="about" className="py-20 sm:py-28">
          <motion.div variants={itemVariants} className="max-w-3xl mx-auto glass-panel glass-panel-hover rounded-3xl p-8 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-gradient">About Me</h2>
            <p className="text-base sm:text-lg leading-relaxed text-white/80">
              I am a passionate web developer from Cambodia with experience in building modern web applications.
              I specialize in creating beautiful, responsive, and functional websites using cutting-edge technologies.
            </p>
          </motion.div>
        </Section>

        <Section id="skills" className="py-20 sm:py-28">
          <motion.h2 variants={itemVariants} className="text-2xl sm:text-3xl font-bold mb-10 text-center text-gradient">
            Skills
          </motion.h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 grid-flow-dense auto-rows-[110px] sm:auto-rows-[130px] gap-3 sm:gap-4 max-w-5xl mx-auto">
            {skillIcons.map((skill) => {
              const featured = FEATURED_SKILLS.has(skill.name);
              return (
                <motion.div
                  key={skill.name}
                  variants={itemVariants}
                  className={featured ? 'col-span-2 row-span-2' : ''}
                >
                  <TiltCard className="h-full rounded-2xl">
                    <div className="h-full w-full glass-panel glass-panel-hover rounded-2xl flex flex-col items-center justify-center gap-2 sm:gap-3 p-4">
                      <span className={`${featured ? 'text-5xl sm:text-6xl' : 'text-3xl sm:text-4xl'} ${skill.color}`}>
                        {skill.icon}
                      </span>
                      <span className={`${featured ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'} text-white font-medium text-center`}>
                        {skill.name}
                      </span>
                    </div>
                  </TiltCard>
                </motion.div>
              );
            })}
          </div>
        </Section>

        <Section id="education" className="py-20 sm:py-28">
          <motion.div variants={itemVariants} className="max-w-3xl mx-auto glass-panel glass-panel-hover rounded-3xl p-8 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-gradient">Education</h2>
            <p className="text-base sm:text-lg text-white/80">
              Studied at Royal University of Phnom Penh, Cambodia.
            </p>
          </motion.div>
        </Section>

        <Section id="contact" className="py-20 sm:py-28">
          <motion.h2 variants={itemVariants} className="text-2xl sm:text-3xl font-bold mb-10 text-center text-gradient">
            Contact
          </motion.h2>
          <motion.div variants={itemVariants} className="max-w-2xl mx-auto glass-panel glass-panel-hover rounded-3xl p-8 sm:p-12 flex flex-col items-center gap-8">
            <div className="flex justify-center gap-4 sm:gap-6 flex-wrap">
              <SocialIcon href="https://facebook.com/Belly.Kheng.Chetra" icon={<FaFacebook />} color="text-blue-400 drop-shadow-glow-blue" />
              <SocialIcon href="https://www.instagram.com/belly_khengchetra?igsh=MThmMjk4ZWY0MDh5cA%3D%3D&utm_source=qr" icon={<FaInstagram />} color="text-pink-400 drop-shadow-glow-pink" />
              <SocialIcon href="https://t.me/chetrathereal" icon={<FaTelegram />} color="text-cyan-400 drop-shadow-glow-cyan" />
              <SocialIcon href="https://www.linkedin.com/in/kheng-chetra-05957b365/" icon={<FaLinkedin />} color="text-blue-400 drop-shadow-glow-blue" />
              <SocialIcon href="https://github.com/khengchetra" icon={<FaGithub />} color="text-gray-300 drop-shadow-glow-gray" />
            </div>
            <div className="flex flex-col items-center gap-3 w-full">
              <a
                href="tel:+85577292269"
                className="w-full sm:w-auto flex items-center justify-center gap-3 text-base sm:text-lg text-white glass-panel glass-panel-hover px-6 py-3 rounded-full font-semibold hover:text-cyan-300 transition-colors"
              >
                <FaPhone className="text-cyan-400" />
                +855 77 29 22 69
              </a>
              <a
                href="mailto:kheng.chetra.belly@gmail.com"
                className="w-full sm:w-auto flex items-center justify-center gap-3 text-base sm:text-lg text-white glass-panel glass-panel-hover px-6 py-3 rounded-full font-semibold hover:text-pink-300 transition-colors"
              >
                <FaEnvelope className="text-pink-400" />
                kheng.chetra.belly@gmail.com
              </a>
            </div>
          </motion.div>
        </Section>
      </main>
    </>
  );
}

/**
 * Scrollspy based on section-top vs. a reference line (below the navbar),
 * rather than a narrow intersection band — a band-based observer misses
 * sections shorter than the band (e.g. the compact Education section).
 */
function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string>(ids[0]);

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const reference = window.innerHeight * 0.35;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= reference) current = el.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ids]);

  return active;
}

function Navbar({
  active,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
}: {
  active: string;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (v: boolean) => void;
}) {
  const { playClick, playHover } = useSound();

  return (
    <header className="fixed top-4 sm:top-6 inset-x-0 z-50 flex justify-center px-4">
      <nav className="glass-nav flex items-center gap-1 rounded-full px-2 py-2 sm:px-3 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.7)]">
        <a href="#hero" onClick={playClick} onMouseEnter={playHover} className="px-3 text-sm sm:text-base font-bold text-gradient whitespace-nowrap">
          CT
        </a>

        <div className="hidden sm:flex items-center gap-1">
          {NAV_SECTIONS.map((section) => (
            <a
              key={section}
              href={`#${section}`}
              onClick={playClick}
              onMouseEnter={playHover}
              className="relative px-4 py-2 rounded-full text-sm font-medium text-white/70 hover:text-white transition-colors"
            >
              {active === section && (
                <motion.span
                  layoutId="nav-active-pill"
                  className="absolute inset-0 rounded-full bg-white/10 border border-cyan-400/40"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10">{section.charAt(0).toUpperCase() + section.slice(1)}</span>
            </a>
          ))}
        </div>

        <button
          className="sm:hidden p-2 text-white text-lg"
          onClick={() => {
            playClick();
            setIsMobileMenuOpen(!isMobileMenuOpen);
          }}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <FaTimes /> : <FaBars />}
        </button>
      </nav>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="glass-nav sm:hidden absolute top-16 rounded-3xl flex flex-col items-stretch py-2 px-2 gap-1 w-[min(90vw,320px)]"
          >
            {NAV_SECTIONS.map((section) => (
              <a
                key={section}
                href={`#${section}`}
                className={`text-center py-3 rounded-2xl font-medium transition-colors ${
                  active === section ? 'bg-white/10 text-cyan-300' : 'text-white/70'
                }`}
                onClick={() => {
                  playClick();
                  setIsMobileMenuOpen(false);
                }}
              >
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function Section({ id, className = '', children }: { id: string; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLElement | null>(null);
  const isInView = useInView(ref, { once: false, margin: '-100px' });

  return (
    <motion.section
      ref={ref}
      id={id}
      className={`container mx-auto px-4 relative z-0 ${className}`}
      variants={containerVariants}
      initial="hidden"
      animate={isInView ? 'show' : 'exit'}
    >
      {children}
    </motion.section>
  );
}

function SocialIcon({ href, icon, color }: { href: string; icon: React.ReactNode; color: string }) {
  const { playClick, playHover } = useSound();
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={playClick}
      onMouseEnter={playHover}
      className={`text-3xl sm:text-4xl ${color}`}
      whileHover={{ scale: 1.2, rotate: 5 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300 }}
    >
      {icon}
    </motion.a>
  );
}

function SoundAwareLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { playClick, playHover } = useSound();
  return (
    <a href={href} className={className} onClick={playClick} onMouseEnter={playHover}>
      {children}
    </a>
  );
}

function SplashScreen() {
  return (
    <motion.div
      className="fixed inset-0 flex items-center justify-center bg-[#030305] z-[100]"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6 } }}
    >
      <div className="absolute inset-0 bg-grid opacity-40" />
      <div className="relative flex flex-col items-center gap-6">
        <motion.div
          className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6 }}
        >
          <motion.div
            className="absolute -inset-2 rounded-full bg-gradient-to-tr from-cyan-400 via-pink-400 to-purple-500 blur-xl opacity-70"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 6, ease: 'linear' }}
          />
          <div className="relative w-full h-full rounded-full overflow-hidden border-2 border-white/20">
            <Image src="/angkorwat.gif" alt="Angkor Wat Animation" fill className="object-cover" priority unoptimized />
          </div>
        </motion.div>
        <motion.p
          className="text-lg sm:text-xl font-semibold text-gradient tracking-widest uppercase"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          Kheng Chetra
        </motion.p>
      </div>
    </motion.div>
  );
}
