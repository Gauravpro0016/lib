"use client";

import React, { createContext, useContext, useState } from "react";

interface JoinModalContextValue {
  isOpen: boolean;
  selectedPlanId: string;
  setSelectedPlanId: (planId: string) => void;
  openJoinModal: (planId?: string) => void;
  closeJoinModal: () => void;
}

const JoinModalContext = createContext<JoinModalContextValue | null>(null);

export function JoinModalProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("full-day");

  const openJoinModal = (planId?: string) => {
    if (planId) setSelectedPlanId(planId);
    setIsOpen(true);
  };

  const closeJoinModal = () => setIsOpen(false);

  return (
    <JoinModalContext.Provider
      value={{
        isOpen,
        selectedPlanId,
        setSelectedPlanId,
        openJoinModal,
        closeJoinModal,
      }}
    >
      {children}
    </JoinModalContext.Provider>
  );
}

export function useJoinModal() {
  const ctx = useContext(JoinModalContext);
  if (!ctx) {
    throw new Error("useJoinModal must be used inside JoinModalProvider");
  }
  return ctx;
}
