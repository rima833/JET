'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Calendar, FolderOpen } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatDate, cn } from '@/lib/utils';
import { SERVICE_CATEGORIES, type Project } from '@/types/database';

export function PortfolioGallery({ projects }: { projects: Project[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', ...SERVICE_CATEGORIES];

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  return (
    <div>
      {/* Category Filters */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Filter portfolio by service category"
      >
        {categories.map((category) => {
          const active = selectedCategory === category;
          const count =
            category === 'All'
              ? projects.length
              : projects.filter((p) => p.category === category).length;

          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(category)}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer',
                active
                  ? 'bg-royal-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300 hover:text-royal-600'
              )}
            >
              {category} ({count})
            </button>
          );
        })}
      </div>

      {/* Results Grid */}
      {filteredProjects.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-4 font-display text-lg font-bold text-navy-900">
            No published projects in this category yet
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            Select another category or contact JUPLEX to discuss a custom
            project.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <motion.article
              key={project.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-royal-300 hover:shadow-xl hover:shadow-navy-900/8"
            >
              <Link href={`/portfolio/${project.slug}`} className="flex h-full flex-col">
                <div className="relative aspect-[16/10] overflow-hidden bg-navy-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.cover_image || '/images/hero-engineering.svg'}
                    alt={project.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <Badge variant="navy">{project.category}</Badge>
                    {project.is_sample && (
                      <Badge variant="gold">Sample Showcase</Badge>
                    )}
                    {project.is_featured && !project.is_sample && (
                      <Badge variant="royal">Featured</Badge>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h2 className="font-display text-lg font-bold text-navy-900 group-hover:text-royal-600 transition-colors">
                      {project.title}
                    </h2>
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600">
                      {project.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                    {project.completion_date ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(project.completion_date)}
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {project.is_sample ? 'Illustrative Capability' : 'Published'}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-royal-600">
                      View Details
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}
