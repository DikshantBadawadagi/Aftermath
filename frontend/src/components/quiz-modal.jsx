import React, { useState } from "react";
import { Button } from "./ui/button";
import { Award } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger } from "./ui/select";
import { useRouter } from "next/navigation";

export default function QuizModal({ keywords, notes }) {
  const [selectedTopic, setSelectedTopic] = useState("");
  const router = useRouter();

  const handleStartQuiz = () => {
    if (!selectedTopic) return;
    // Store context in localStorage so the quiz page can use it for relevant questions
    if (typeof window !== "undefined") {
      localStorage.setItem("quizContext", notes || "");
      localStorage.setItem("quizKeywords", keywords?.join(", ") || "");
    }
    router.push(`/test/quiz/${encodeURIComponent(selectedTopic)}`);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="bg-purple-600 hover:bg-purple-700 gap-1">
          <Award className="h-4 w-4" />
          Take Quiz
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Select a Topic</DialogTitle>
        <DialogDescription>
          Choose a topic for your quiz from the dropdown below.
        </DialogDescription>
        <Select onValueChange={(value) => setSelectedTopic(value)}>
          <SelectTrigger className="w-full mt-4">
            {selectedTopic ? selectedTopic : "Select a topic"}
          </SelectTrigger>
          <SelectContent className="bg-white">
            {keywords?.map((topic) => (
              <SelectItem key={topic} value={topic}>
                {topic}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          className="bg-[#8200DA] w-full hover:bg-[#8200DA] hover:opacity-80"
          onClick={handleStartQuiz}
          disabled={!selectedTopic}
        >
          Take Quiz
        </Button>
      </DialogContent>
    </Dialog>
  );
}
