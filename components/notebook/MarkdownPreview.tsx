'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

interface MarkdownPreviewProps {
  content: string;
}

export default function MarkdownPreview({ content }: MarkdownPreviewProps) {
  return (
    <div className="prose prose-zinc dark:prose-invert max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          table: ({ ...props }) => (
            <div className="overflow-x-auto">
              <table {...props} className="min-w-full" />
            </div>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const isInline = !match;
            return isInline ? (
              <code
                className="rounded bg-zinc-100 px-1 py-0.5 text-sm dark:bg-zinc-800"
                {...props}
              >
                {children}
              </code>
            ) : (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          pre: ({ ...props }) => (
            <pre
              className="overflow-x-auto rounded-lg bg-zinc-900 p-4"
              {...props}
            />
          ),
          a: ({ ...props }) => (
            <a
              className="text-primary underline-offset-4 hover:underline"
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            />
          ),
          blockquote: ({ ...props }) => (
            <blockquote
              className="border-l-4 border-primary pl-4 italic"
              {...props}
            />
          ),
          h1: ({ ...props }) => (
            <h1 className="mb-4 mt-6 text-3xl font-bold" {...props} />
          ),
          h2: ({ ...props }) => (
            <h2 className="mb-3 mt-5 text-2xl font-semibold" {...props} />
          ),
          h3: ({ ...props }) => (
            <h3 className="mb-2 mt-4 text-xl font-semibold" {...props} />
          ),
          ul: ({ ...props }) => (
            <ul className="my-4 ml-6 list-disc space-y-2" {...props} />
          ),
          ol: ({ ...props }) => (
            <ol className="my-4 ml-6 list-decimal space-y-2" {...props} />
          ),
          li: ({ ...props }) => <li className="leading-7" {...props} />,
          p: ({ ...props }) => (
            <p className="mb-4 leading-7" {...props} />
          ),
          hr: ({ ...props }) => (
            <hr className="my-8 border-zinc-200 dark:border-zinc-800" {...props} />
          ),
          img: ({ ...props }) => (
            <img className="rounded-lg" {...props} />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}