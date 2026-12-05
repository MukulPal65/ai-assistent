const FALLBACK =
  "I found passages that may be related, but I could not write a reliable " +
  "answer from them. Please read the sources below.";

function isRefusal(text) {
  return /^\s*not in my notes/i.test(text || "");
}

// True when the reply has almost no real words once [1]-style markers
// are removed, for example "[1] [2] [3]".
function isEmptyAnswer(text) {
  const withoutMarkers = (text || "").replace(/\[\d+\]/g, "");
  const letters = withoutMarkers.match(/\p{L}/gu) || [];
  return letters.length < 15;
}

async function answerFromNotes(ask, messages) {
  let reply = ((await ask(messages)) || "").trim();
  if (isRefusal(reply)) return { kind: "refusal", text: "Not in my notes." };
  if (!isEmptyAnswer(reply)) return { kind: "answer", text: reply };

  // One retry with a plainer instruction
  const last = messages[messages.length - 1];
  const retryMessages = [
    ...messages.slice(0, -1),
    {
      role: "user",
      content:
        last.content +
        "\n\nWrite your answer as full sentences in your own words, then add " +
        "the source number in square brackets. Do not reply with only numbers.",
    },
  ];
  reply = ((await ask(retryMessages)) || "").trim();
  if (isRefusal(reply)) return { kind: "refusal", text: "Not in my notes." };
  if (!isEmptyAnswer(reply)) return { kind: "answer", text: reply };

  return { kind: "failed", text: FALLBACK };
}

module.exports = { answerFromNotes, isEmptyAnswer, isRefusal, FALLBACK };