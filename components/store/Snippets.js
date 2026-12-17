import { parseHtmlSnippet } from "@/lib/snippets";

/** Server component rendering admin-configured Header / Body / Footer HTML & tracking snippets. */
export default function SnippetBlock({ html, prefix }) {
  const tokens = parseHtmlSnippet(html);
  if (!tokens.length) return null;

  return (
    <>
      {tokens.map((t, i) => {
        const key = `${prefix}-${i}`;
        if (t.type === "meta") return <meta key={key} {...t.props} />;
        if (t.type === "link") return <link key={key} {...t.props} />;
        if (t.type === "style") {
          return <style key={key} {...t.props} dangerouslySetInnerHTML={{ __html: t.content }} />;
        }
        if (t.type === "script") {
          return t.props.src ? (
            <script key={key} {...t.props} />
          ) : (
            <script key={key} {...t.props} dangerouslySetInnerHTML={{ __html: t.content }} />
          );
        }
        if (t.type === "noscript") {
          return <noscript key={key} {...t.props} dangerouslySetInnerHTML={{ __html: t.content }} />;
        }
        return <div key={key} style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: t.content }} />;
      })}
    </>
  );
}
