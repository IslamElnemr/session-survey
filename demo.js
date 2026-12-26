// Sample survey, used only when the address contains ?demo=1. Nothing is sent.
window.DEMO_FORM = {
  ok: true, session: "DEMO", wave: 1, title: "Sample survey", minutes: 2,
  intro: ["This is a sample with made-up questions. Your answers are not sent anywhere."],
  consent: "I understand that this is a sample.",
  parts: [
    { id: "S1", title: "Your study habits", items: [
      { id: "s1", type: "one", text: "When do you study most?", options: ["Morning", "Afternoon", "Evening", "Night"] },
      { id: "s2", type: "many", text: "What do you study from? (choose all that apply)", options: ["Books", "Lectures", "Videos"], other: true },
      { id: "s3", type: "number", text: "Hours of sleep on a normal night", unit: "hours", min: 0, max: 24 }
    ]},
    { id: "S2", title: "Your opinion", help: "How often is each sentence true for you?", scale: [["Never", 0], ["Rarely", 1], ["Sometimes", 2], ["Often", 3], ["Always", 4]], items: [
      { id: "s4", text: "I plan my week before it starts." },
      { id: "s5", text: "I review a lecture on the same day." }
    ]},
    { id: "S3", title: "One timed question", limit: 60, help: "You have one minute.", cases: [
      { title: "Case 1", text: "A made-up case description goes here.", items: [{ id: "s6", type: "sure", text: "What is your answer?" }] }
    ]}
  ]
};
