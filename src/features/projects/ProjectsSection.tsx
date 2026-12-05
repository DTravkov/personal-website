"use client";

import { useLocale } from "@/features/locale/LocaleProvider";
import { SkillsTerminal } from "@/features/skills/SkillsTerminal";
import { BracketTag } from "@/shared/ui/BracketTag";
import { DefinitionList } from "@/shared/ui/DefinitionList";
import { ProjectCover } from "./ProjectCover";
import { isProjectSceneId } from "./projectScenes";
import { projectRepositories } from "./projectLinks";
import styles from "./projects.module.css";

export function ProjectsSection() {
  const { dictionary } = useLocale();
  const { projects } = dictionary;

  return (
    <section
      id="projects"
      data-tear=""
      className={styles.projects}
      data-theme="dark"
      aria-labelledby="projects-title"
    >
      <div className="wrap">
        <h2 className={styles.title} id="projects-title">
          {projects.heading}
        </h2>

        <ol className={styles.stack}>
          {projects.items.map((project) => {
            const repository = isProjectSceneId(project.scene)
              ? projectRepositories[project.scene]
              : undefined;
            return (
              <li key={project.scene} className={styles.item}>
                <article
                  className={styles.card}
                  aria-labelledby={`project-${project.scene}`}
                >
                  <div className={styles.cover}>
                    <ProjectCover scene={project.scene} />
                  </div>
                  <div className={styles.body}>
                    <BracketTag>{project.tag}</BracketTag>
                    <h3 id={`project-${project.scene}`} className={styles.name}>
                      {project.title}
                    </h3>
                    <p className={styles.description}>{project.description}</p>
                    <DefinitionList
                      className={styles.facts}
                      items={
                        repository
                          ? [
                              ...project.facts,
                              {
                                term: projects.githubLabel,
                                description: (
                                  <a href={repository}>
                                    {repository.replace(
                                      "https://github.com/",
                                      "",
                                    )}{" "}
                                    ↗
                                  </a>
                                ),
                              },
                            ]
                          : project.facts
                      }
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ol>

        <SkillsTerminal />
      </div>
    </section>
  );
}
