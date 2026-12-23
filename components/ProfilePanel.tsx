"use client";
import { useMotionPreference } from "./useMotionPreference";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowDown, ArrowDownToLine, ArrowUpRight, Mail } from "lucide-react";
import type { PointerEvent } from "react";
import { Github, Linkedin } from "./BrandIcons";
import { experience, profile } from "@/content/portfolio";
import { asset } from "@/content/paths";
import { currentRoles } from "@/content/role-dates";
import RoleIntro from "./RoleIntro";
import BuildJourney from "./BuildJourney";
import { useToday } from "./useToday";

export default function ProfilePanel({
  openProjects,
  openExperience,
}: {
  openProjects: (projectTitle?: string) => void;
  openExperience: () => void;
}) {
  const reduced = useMotionPreference();
  const rolesNow = currentRoles(experience, useToday());
  const x = useMotionValue(0),
    y = useMotionValue(0);
  const rotateX = useSpring(x, { stiffness: 180, damping: 24 }),
    rotateY = useSpring(y, { stiffness: 180, damping: 24 });
  function tilt(event: PointerEvent<HTMLElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set(-((event.clientY - box.top) / box.height - 0.5) * 5);
    y.set(((event.clientX - box.left) / box.width - 0.5) * 5);
  }
  return (
    <>
      <section className="classic-hero" aria-labelledby="hero-title">
        <div className="classic-hero-grid">
          <div className="classic-hero-copy">
            <p className="classic-status">
              <span aria-hidden="true" />
              {profile.availability}
            </p>
            <h1 id="hero-title">
              Ian Abiel
              <br />
              <em>Wangsa.</em>
            </h1>
            <RoleIntro />
            <p className="classic-location">
              Computer Science and Mathematics at NUS, Singapore
            </p>
            <p className="classic-intro">{profile.introduction}</p>
            <div className="classic-actions">
              <button
                className="classic-primary"
                onClick={() => openProjects()}
              >
                View projects <ArrowUpRight size={19} />
              </button>
              <a
                className="classic-secondary"
                href={profile.resumeUrl}
                target="_blank"
                rel="noreferrer"
              >
                Résumé <ArrowDownToLine size={19} />
              </a>
            </div>
            <div className="classic-socials">
              <a href={profile.github} target="_blank" rel="noreferrer">
                <Github size={19} />
                GitHub
              </a>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                <Linkedin size={19} />
                LinkedIn
              </a>
              <a href={`mailto:${profile.email}`}>
                <Mail size={19} />
                Email
              </a>
              <a href="#life-in-pictures" className="classic-photo-shortcut">
                Life in pictures <ArrowDown size={15} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="classic-portrait-wrap">
            <span className="classic-tape" aria-hidden="true" />
            <span className="classic-paint" aria-hidden="true" />
            <motion.figure
              onPointerMove={tilt}
              onPointerLeave={() => {
                x.set(0);
                y.set(0);
              }}
              style={{ rotateX, rotateY }}
              className="classic-portrait"
            >
              <div className="classic-portrait-image">
                <img
                  src={asset("images/ian-westminster-960.webp")}
                  srcSet={`${asset("images/ian-westminster-960.webp")} 960w, ${asset("images/ian-westminster-1600.webp")} 1600w`}
                  sizes="(min-width:1200px) 350px,(min-width:700px) 35vw,80vw"
                  width={960}
                  height={1200}
                  fetchPriority="high"
                  alt="Ian in front of Westminster Abbey in London"
                />
              </div>
              <figcaption>
                <span>London, United Kingdom</span>
              </figcaption>
            </motion.figure>
          </div>
        </div>
      </section>
      <section className="profile-section classic-about" aria-labelledby="about-title">
        <div>
          <h2 id="about-title" className="section-title">About <em>me.</em></h2>
          <div className="classic-now">
            {rolesNow.length > 0 && (
              <>
                <h3>Right now</h3>
                <ul>
                  {rolesNow.map((job) => (
                    <li key={job.company}>
                      <strong>{job.company}</strong>
                      <span>{job.role.split(" · ")[0]}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button type="button" onClick={openExperience}>
              See all experience
            </button>
          </div>
        </div>
        <div className="classic-about-copy">
          <p>
            I am a Computer Science and Mathematics double major at NUS. I
            enjoy following a problem from raw data to something people can
            use. My work spans software engineering, applied AI and quantitative
            systems, from market-data pipelines to everyday web and mobile
            tools.
          </p>
          <p>
            I like connecting the whole system: the data, the backend and the
            interface. I have worked on recruitment portals and sourcing
            automation at CTES, and market-data infrastructure and backtests at
            Caerus.
            Across my projects, I care about the details that make software
            dependable—clear behavior, useful feedback, testing and recovery
            when something goes wrong.
          </p>
          <p>
            Outside engineering, I have organised student events, taught
            programming and contributed to community projects. My time as an
            Air Force signals commander during National Service shaped how I
            work with others: communicate clearly, take responsibility and
            follow through.
          </p>
        </div>
      </section>
      <BuildJourney openProjects={openProjects} />
    </>
  );
}
