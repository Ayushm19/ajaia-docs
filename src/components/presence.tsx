import type { Person } from "@/lib/live";
import { Avatar } from "./person";

const list = (names: string[]) => (names.length > 2 ? `${names.length} people are` : `${names.join(" and ")} ${names.length > 1 ? "are" : "is"}`);

/** Who else has this document open, and who is typing right now. */
export function Presence({ people }: { people: Person[] }) {
  // One face per person, even with the document open in two windows
  const names = [...new Set(people.map(({ name }) => name))];
  if (!names.length) return null;
  const typing = names.filter((name) => people.some((person) => person.name === name && person.typing));
  const first = (name: string) => name.split(/\s+/)[0];
  return (
    <span className="presence">
      <span className="sr-only" role="status">{`${list(names)} here`}</span>
      {/* data-room keeps space for the longest text, so the bar does not shift each time someone starts typing */}
      <span className="presence-text" data-room={`${list(names.map(first))} typing`} aria-hidden="true">
        {typing.length ? (
          <strong>
            <i /> {list(typing.map(first))} typing
          </strong>
        ) : (
          `${list(names.map(first))} here`
        )}
      </span>
      <span className="faces" title={names.join(", ")}>
        {names.slice(0, 4).map((name) => (
          <Avatar key={name} name={name} />
        ))}
      </span>
    </span>
  );
}
