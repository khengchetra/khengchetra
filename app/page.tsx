'use client';

import { useEffect, useState } from 'react';
import React from 'react';
import dynamic from 'next/dynamic';
import { motion, useInView, AnimatePresence, useScroll, useTransform, type Variants } from 'framer-motion';
import {
  FaFacebook, FaInstagram, FaTelegram, FaLinkedin, FaGithub, FaBars, FaTimes, FaChevronDown, FaPhone, FaEnvelope,
} from 'react-icons/fa';
import {
  SiPhp, SiLaravel, SiJavascript, SiReact, SiTypescript,
  SiSpringboot, SiPostgresql, SiVuedotjs, SiNextdotjs, SiTailwindcss,
  SiGit, SiGithub, SiNodedotjs, SiPython, SiSharp, SiHtml5, SiCss3, SiFlutter, SiExpress,
} from 'react-icons/si';
import { TbBrandReactNative } from 'react-icons/tb';
import { FaCoffee } from 'react-icons/fa';
import Image from 'next/image';
import TiltCard from '@/components/TiltCard';
import { KhmerCorner, KhmerDivider } from '@/components/KhmerOrnament';

const AngkorScene = dynamic(() => import('@/components/AngkorScene'), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-black" />,
});

const NAV_SECTIONS = ['hero', 'about', 'skills', 'education', 'contact'] as const;
const NAV_LABELS: Record<(typeof NAV_SECTIONS)[number], string> = {
  hero: 'Home',
  about: 'About',
  skills: 'Skills',
  education: 'Education',
  contact: 'Contact',
};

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
  { name: 'PHP', icon: <SiPhp /> },
  { name: 'Laravel', icon: <SiLaravel /> },
  { name: 'JavaScript', icon: <SiJavascript /> },
  { name: 'React', icon: <SiReact /> },
  { name: 'React Native', icon: <TbBrandReactNative /> },
  { name: 'Flutter', icon: <SiFlutter /> },
  { name: 'TypeScript', icon: <SiTypescript /> },
  { name: 'Spring Boot', icon: <SiSpringboot /> },
  { name: 'SQL', icon: <SiPostgresql /> },
  { name: 'Vue', icon: <SiVuedotjs /> },
  { name: 'Next.js', icon: <SiNextdotjs /> },
  { name: 'Tailwind CSS', icon: <SiTailwindcss /> },
  { name: 'Java', icon: <FaCoffee /> },
  { name: 'Git', icon: <SiGit /> },
  { name: 'GitHub', icon: <SiGithub /> },
  { name: 'Node.js', icon: <SiNodedotjs /> },
  { name: 'Express', icon: <SiExpress /> },
  { name: 'Python', icon: <SiPython /> },
  { name: 'C#', icon: <SiSharp /> },
  { name: 'HTML', icon: <SiHtml5 /> },
  { name: 'CSS', icon: <SiCss3 /> },
];

const FEATURED_SKILLS = new Set(['React', 'React Native', 'Next.js', 'TypeScript', 'Node.js']);

export default function Home() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const activeSection = useActiveSection(NAV_SECTIONS);

  // the live temple stays behind the whole page; it dims as you scroll into the content
  const { scrollY } = useScroll();
  const dim = useTransform(scrollY, (v) => Math.min(v / 650, 1) * 0.72);

  return (
    <>
      {/* Backdrop: live 3D sunrise over Angkor Wat */}
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <AngkorScene embedded className="absolute inset-0" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/50 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-[#0c0805] via-[#0c0805]/75 to-transparent" />
        <motion.div className="absolute inset-0 bg-[#0c0805]" style={{ opacity: dim }} />
      </div>

      <main className="min-h-screen relative z-10">
        <Navbar
          active={activeSection}
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
        />

        {/* Hero: the temple owns the upper screen; profile + name sit along the bottom */}
        <Section id="hero" className="min-h-[100svh] flex flex-col justify-end pt-28 pb-16 sm:pb-12">
          <div className="w-full max-w-4xl mx-auto flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-8 text-center sm:text-left">
            <motion.div variants={itemVariants} className="shrink-0">
              <TempleNichePortrait />
            </motion.div>

            <div className="flex-1 min-w-0">
              <motion.p variants={itemVariants} className="font-moul text-sm sm:text-base text-amber-200/90 [text-shadow:0_2px_10px_rgba(0,0,0,0.8)]">
                សូមស្វាគមន៍
              </motion.p>
              <motion.h1
                variants={itemVariants}
                className="font-serif-display font-bold tracking-[0.08em] text-4xl sm:text-6xl leading-tight text-gold [filter:drop-shadow(0_3px_10px_rgba(0,0,0,0.85))]"
              >
                KHENG CHETRA
              </motion.h1>
              <motion.p
                variants={itemVariants}
                className="mt-1 font-serif-display text-lg sm:text-2xl italic text-[#f3e6cc]/90 [text-shadow:0_2px_10px_rgba(0,0,0,0.8)]"
              >
                Developer · Cambodia
              </motion.p>

              <motion.div variants={itemVariants} className="flex flex-wrap gap-3 justify-center sm:justify-start mt-5">
                <a href="#skills" className="btn-gold px-6 py-2.5 rounded-full font-bold text-sm sm:text-base">
                  See my work
                </a>
                <a
                  href="/angkor"
                  className="khmer-nav px-6 py-2.5 rounded-full font-semibold text-sm sm:text-base text-amber-100 hover:text-white hover:border-amber-300/70 transition-colors"
                >
                  Explore Angkor Wat 3D
                </a>
                <a
                  href="#contact"
                  className="khmer-nav px-6 py-2.5 rounded-full font-semibold text-sm sm:text-base text-amber-100 hover:text-white hover:border-amber-300/70 transition-colors"
                >
                  Get in touch
                </a>
              </motion.div>
            </div>
          </div>

          <motion.a
            href="#about"
            variants={itemVariants}
            className="hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 items-center text-amber-200/60 hover:text-amber-100 transition-colors"
            aria-label="Scroll to About section"
          >
            <motion.span animate={{ y: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>
              <FaChevronDown />
            </motion.span>
          </motion.a>
        </Section>

        <Section id="about" className="py-20 sm:py-28">
          <motion.div variants={itemVariants}>
            <KhmerPanel className="max-w-3xl mx-auto p-8 sm:p-12 text-center">
              <SectionTitle km="អំពីខ្ញុំ" en="About Me" />
              <p className="text-base sm:text-lg leading-relaxed text-[#f3e6cc]/85">
                I am a passionate web developer from Cambodia with experience in building modern web applications.
                I specialize in creating beautiful, responsive, and functional websites using cutting-edge technologies.
              </p>
            </KhmerPanel>
          </motion.div>
        </Section>

        <Section id="skills" className="py-20 sm:py-28">
          <motion.div variants={itemVariants}>
            <SectionTitle km="ជំនាញ" en="Skills" />
          </motion.div>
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
                    <div className="h-full w-full khmer-panel khmer-panel-hover rounded-2xl flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 [transform:translateZ(0)]">
                      <span
                        className={`${featured ? 'text-5xl sm:text-6xl' : 'text-3xl sm:text-4xl'} text-amber-300 [filter:drop-shadow(0_0_10px_rgba(230,170,80,0.45))] [transform:translateZ(30px)]`}
                      >
                        {skill.icon}
                      </span>
                      <span className={`${featured ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'} text-[#f3e6cc] font-medium text-center`}>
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
          <motion.div variants={itemVariants}>
            <KhmerPanel className="max-w-3xl mx-auto p-8 sm:p-12 text-center">
              <SectionTitle km="ការសិក្សា" en="Education" />
              <p className="text-base sm:text-lg text-[#f3e6cc]/85">
                Studied at Royal University of Phnom Penh, Cambodia.
              </p>
            </KhmerPanel>
          </motion.div>
        </Section>

        <Section id="contact" className="py-20 sm:py-28">
          <motion.div variants={itemVariants}>
            <KhmerPanel className="max-w-2xl mx-auto p-8 sm:p-12 flex flex-col items-center gap-8">
              <SectionTitle km="ទំនាក់ទំនង" en="Contact" className="mb-0" />
              <div className="flex justify-center gap-4 sm:gap-6 flex-wrap">
                <SocialIcon href="https://facebook.com/Belly.Kheng.Chetra" icon={<FaFacebook />} label="Facebook" />
                <SocialIcon href="https://www.instagram.com/belly_khengchetra?igsh=MThmMjk4ZWY0MDh5cA%3D%3D&utm_source=qr" icon={<FaInstagram />} label="Instagram" />
                <SocialIcon href="https://t.me/chetrathereal" icon={<FaTelegram />} label="Telegram" />
                <SocialIcon href="https://www.linkedin.com/in/kheng-chetra-05957b365/" icon={<FaLinkedin />} label="LinkedIn" />
                <SocialIcon href="https://github.com/khengchetra" icon={<FaGithub />} label="GitHub" />
              </div>
              <div className="flex flex-col items-center gap-3 w-full">
                <a
                  href="tel:+85577292269"
                  className="w-full sm:w-auto flex items-center justify-center gap-3 text-base sm:text-lg khmer-nav px-6 py-3 rounded-full font-semibold text-[#f3e6cc] hover:text-white hover:border-amber-300/70 transition-colors"
                >
                  <FaPhone className="text-amber-300" />
                  +855 77 29 22 69
                </a>
                <a
                  href="mailto:kheng.chetra.belly@gmail.com"
                  className="w-full sm:w-auto flex items-center justify-center gap-3 text-base sm:text-lg khmer-nav px-6 py-3 rounded-full font-semibold text-[#f3e6cc] hover:text-white hover:border-amber-300/70 transition-colors"
                >
                  <FaEnvelope className="text-amber-300" />
                  kheng.chetra.belly@gmail.com
                </a>
              </div>
            </KhmerPanel>
          </motion.div>
        </Section>

        <footer className="relative pb-10 text-center">
          <KhmerDivider className="mx-auto w-56 opacity-70" />
          <p className="mt-2 text-xs text-amber-100/50">© Kheng Chetra · Made in Cambodia 🇰🇭</p>
        </footer>
      </main>
    </>
  );
}

/** Profile photo framed like a temple niche: pointed arch with a gilded border. */
function TempleNichePortrait() {
  const arch = '50% 50% 14px 14px / 42% 42% 14px 14px';
  return (
    <div className="relative">
      <div className="absolute -inset-3 blur-2xl bg-amber-500/25" style={{ borderRadius: arch }} />
      <div
        className="relative p-[3px] w-28 h-36 sm:w-36 sm:h-48 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.9)]"
        style={{ borderRadius: arch, background: 'linear-gradient(180deg,#fbe7b2,#d4a24c 50%,#7a4e18)' }}
      >
        <div className="relative w-full h-full p-[3px] bg-[#1a1008]" style={{ borderRadius: arch }}>
          <div className="relative w-full h-full overflow-hidden ring-1 ring-amber-300/40" style={{ borderRadius: arch }}>
            <Image src="/profilenew.png" alt="Kheng Chetra" fill sizes="144px" className="object-cover" priority />
          </div>
        </div>
      </div>
      <KhmerDivider className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-40 sm:w-48" />
    </div>
  );
}

function KhmerPanel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`khmer-panel khmer-panel-hover rounded-3xl ${className}`}>
      <KhmerCorner className="absolute top-3 left-3 w-7 h-7" />
      <KhmerCorner className="absolute top-3 right-3 w-7 h-7 -scale-x-100" />
      <KhmerCorner className="absolute bottom-3 left-3 w-7 h-7 -scale-y-100" />
      <KhmerCorner className="absolute bottom-3 right-3 w-7 h-7 -scale-100" />
      {children}
    </div>
  );
}

function SectionTitle({ km, en, className = 'mb-8' }: { km: string; en: string; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <p className="font-moul text-base sm:text-lg text-amber-200/80 leading-loose">{km}</p>
      <h2 className="font-serif-display font-bold tracking-[0.12em] uppercase text-3xl sm:text-4xl text-gold">{en}</h2>
      <KhmerDivider className="mx-auto mt-2 w-60 sm:w-72" />
    </div>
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

  return (
    <header className="fixed top-4 sm:top-6 inset-x-0 z-50 flex justify-center px-4">
      <nav className="khmer-nav flex items-center gap-1 rounded-full px-2 py-2 sm:px-3 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.7)]">
        <a href="#hero" className="px-3 font-serif-display text-lg font-bold text-gold whitespace-nowrap">
          KC
        </a>

        <div className="hidden sm:flex items-center gap-1">
          {NAV_SECTIONS.map((section) => (
            <a
              key={section}
              href={`#${section}`}
              className={`relative px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                active === section ? 'text-amber-100' : 'text-[#f3e6cc]/65 hover:text-amber-100'
              }`}
            >
              {active === section && (
                <motion.span
                  layoutId="nav-active-pill"
                  className="absolute inset-0 rounded-full bg-amber-400/15 border border-amber-300/45"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10">{NAV_LABELS[section]}</span>
            </a>
          ))}
        </div>

        <button
          className="sm:hidden p-2 text-amber-100 text-lg"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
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
            className="khmer-nav sm:hidden absolute top-16 rounded-3xl flex flex-col items-stretch py-2 px-2 gap-1 w-[min(90vw,320px)]"
          >
            {NAV_SECTIONS.map((section) => (
              <a
                key={section}
                href={`#${section}`}
                className={`text-center py-3 rounded-2xl font-medium transition-colors ${
                  active === section ? 'bg-amber-400/15 text-amber-100' : 'text-[#f3e6cc]/70'
                }`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {NAV_LABELS[section]}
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
      className={`container mx-auto px-4 relative ${className}`}
      variants={containerVariants}
      initial="hidden"
      animate={isInView ? 'show' : 'exit'}
    >
      {children}
    </motion.section>
  );
}

function SocialIcon({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="w-14 h-14 sm:w-16 sm:h-16 rounded-full khmer-nav flex items-center justify-center text-2xl sm:text-3xl text-amber-300 hover:text-amber-100 hover:border-amber-300/70"
      whileHover={{ scale: 1.12, rotate: 5 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300 }}
    >
      {icon}
    </motion.a>
  );
}
