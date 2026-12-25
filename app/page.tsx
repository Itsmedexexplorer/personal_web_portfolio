import type { Metadata } from "next";
import { getContent } from "@/lib/content/store";
import { getActivity, getLatestRepo } from "@/lib/github";
import Boat from "@/components/site/Boat";
import { Archive, Contact, Garden, Hero, Journey, Lanterns, Meadow, Nav, Questions, Thinking, Work } from "@/components/site/Sections";
import { homeJsonLd, ld } from "@/lib/seo";
import "./boat.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Static, refreshed hourly for GitHub data and instantly when the studio publishes.
export const revalidate = 3600;

const NO_DAYS: never[] = [];

function ago(iso: string) {
  const h = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 36e5));
  const [n, unit] = h < 24 ? [h, "hour"] : [Math.round(h / 24), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

export default async function Home() {
  const content = await getContent();
  const { profile, projects } = content;
  const [activity, latest] = await Promise.all([getActivity(profile.githubUser), getLatestRepo(profile.githubUser)]);
  const building = profile.building
    ? `Right now I'm building ${profile.building}.`
    : latest ? `Right now I'm building ${latest.name.replace(/[-_]+/g, " ")}, last pushed ${ago(latest.pushedAt)} ago.` : "";

  return (
    <Boat days={activity?.days ?? NO_DAYS} content={{ profile, projects, wins: content.wins, skills: content.skills, certs: content.certs, resumeUrl: content.resumeUrl }}>
      <a className="skip" href="#work">Skip to work</a>
      <Nav name={profile.name} />
      <main>
        <Hero profile={profile} resumeUrl={content.resumeUrl} />
        <Meadow data={activity} profile={profile} building={building} />
        <Work projects={projects} />
        <Archive items={content.archive} />
        <Thinking statement={profile.statement} items={content.principles} projects={projects} />
        <Journey entries={content.log} />
        <Lanterns wins={content.wins} />
        <Garden groups={content.skills} />
        <Questions items={content.faq} certs={content.certs} />
        <Contact profile={profile} resumeUrl={content.resumeUrl} />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld(homeJsonLd(content))} />
    </Boat>
  );
}
