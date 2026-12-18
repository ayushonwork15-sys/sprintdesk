import { Fragment } from 'react';

const renderInline = (text) => {
  const tokens = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#1A73E8] font-mono text-[12.5px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
};

export default function MarkdownMessage({ content = '' }) {
  const lines = String(content).split('\n');
  const blocks = [];
  let listItems = [];
  let inCodeBlock = false;
  let codeLines = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushList();
      if (inCodeBlock) {
        blocks.push({ type: 'code', text: codeLines.join('\n') });
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      flushList();
      blocks.push({ type: 'heading', text: trimmed.replace(/^#{2,3}\s+/, '') });
    } else if (/^[-*_]{3,}$/.test(trimmed)) {
      flushList();
      blocks.push({ type: 'hr' });
    } else if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      listItems.push(trimmed.replace(/^([-*•]|\d+\.)\s+/, ''));
    } else if (trimmed === '') {
      flushList();
    } else {
      flushList();
      blocks.push({ type: 'paragraph', text: trimmed });
    }
  }

  flushList();
  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({ type: 'code', text: codeLines.join('\n') });
  }

  return (
    <div className="space-y-3.5 text-[15px] leading-[1.7] text-slate-700">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h4 key={idx} className="text-[15.5px] font-semibold text-slate-900 pt-1.5">
              {renderInline(block.text)}
            </h4>
          );
        }
        if (block.type === 'hr') {
          return <hr key={idx} className="border-slate-200 my-2" />;
        }
        if (block.type === 'list') {
          return (
            <ul key={idx} className="space-y-2 pl-5 list-disc marker:text-[#4285F4]">
              {block.items.map((item, i) => (
                <li key={i} className="pl-1">
                  {renderInline(item)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="rounded-2xl bg-[#1E1F22] text-slate-100 p-4 text-[13px] font-mono overflow-x-auto leading-relaxed"
            >
              <code>{block.text}</code>
            </pre>
          );
        }
        return <p key={idx}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
