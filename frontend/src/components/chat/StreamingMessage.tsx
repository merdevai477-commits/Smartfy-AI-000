import { useState, useEffect, useRef } from "react";

interface StreamingMessageProps {
  content: string;
  isStreaming?: boolean;
  speed?: number;
}

export function StreamingMessage({ content, isStreaming, speed = 12 }: StreamingMessageProps) {
  const [displayedContent, setDisplayedContent] = useState("");
  const indexRef = useRef(0);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    if (hasAnimated) {
      setDisplayedContent(content);
      return;
    }
    if (!content) return;

    const interval = setInterval(() => {
      if (indexRef.current < content.length) {
        indexRef.current += 1;
        setDisplayedContent(content.slice(0, indexRef.current));
      } else {
        clearInterval(interval);
        setHasAnimated(true);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [content, speed, hasAnimated]);

  const formatContent = (text: string) => {
    const lines = text.split("\n");
    return lines.map((line, i) => {
      // Bold
      let formatted = line.replace(
        /\*\*(.*?)\*\*/g,
        '<strong class="text-white/95 font-semibold">$1</strong>'
      );

      // Headers
      if (line.startsWith("### ")) {
        return (
          <h3
            key={i}
            className="text-white font-bold text-[15px] mt-4 mb-1.5 flex items-center gap-2"
            dangerouslySetInnerHTML={{ __html: formatted.replace("### ", "") }}
          />
        );
      }
      if (line.startsWith("## ")) {
        return (
          <h2
            key={i}
            className="text-white font-bold text-[17px] mt-4 mb-2 pb-1.5 border-b border-white/[0.04] flex items-center gap-2"
            dangerouslySetInnerHTML={{ __html: formatted.replace("## ", "") }}
          />
        );
      }

      // List items with bullet
      if (line.startsWith("- ") || line.startsWith("• ")) {
        return (
          <div key={i} className="flex items-start gap-2.5 my-[3px] group/item">
            <span className="w-[5px] h-[5px] rounded-full bg-violet-400/60 mt-[7px] flex-shrink-0 group-hover/item:bg-violet-400 transition-colors" />
            <span
              className="flex-1"
              dangerouslySetInnerHTML={{ __html: formatted.replace(/^[-•]\s/, "") }}
            />
          </div>
        );
      }

      // Numbered list
      if (/^\d+\.\s/.test(line)) {
        const num = line.match(/^(\d+)\./)?.[1] || "1";
        return (
          <div key={i} className="flex items-start gap-2.5 my-[3px]">
            <span className="w-5 h-5 rounded-md bg-violet-500/10 border border-violet-500/15 flex items-center justify-center text-[10px] font-bold text-violet-400 flex-shrink-0 mt-0.5">
              {num}
            </span>
            <span
              className="flex-1"
              dangerouslySetInnerHTML={{
                __html: formatted.replace(/^\d+\.\s/, ""),
              }}
            />
          </div>
        );
      }

      // Emoji prefixed lines
      if (/^[✨🚀💡📌✅⚡🎯📊📱📧🔍💰🔥]/.test(line)) {
        return (
          <div
            key={i}
            className="my-[3px] pl-1"
            dangerouslySetInnerHTML={{ __html: formatted }}
          />
        );
      }

      // Empty lines
      if (line.trim() === "") return <div key={i} className="h-2.5" />;

      return (
        <div
          key={i}
          className="my-[3px]"
          dangerouslySetInnerHTML={{ __html: formatted }}
        />
      );
    });
  };

  return (
    <div className="text-[13.5px] leading-[1.75] text-white/70 font-[450] select-text">
      {formatContent(displayedContent)}
      {isStreaming && (
        <span
          className="inline-block w-[2px] h-[14px] ml-0.5 align-middle rounded-full"
          style={{
            background: "linear-gradient(180deg, #A78BFA, #7C3AED)",
            boxShadow: "0 0 6px rgba(167,139,250,0.5)",
            animation: "agent-cursor-blink 0.6s ease-in-out infinite",
          }}
        />
      )}
    </div>
  );
}
