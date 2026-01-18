
import { cn } from "@/lib/utils"

interface ScrumProgressBarProps {
    progress: number // 0 to 100
    className?: string
}

export function ScrumProgressBar({ progress, className }: ScrumProgressBarProps) {
    // Determine color based on progress
    let colorClass = "bg-primary"
    if (progress === 100) colorClass = "bg-green-500"
    else if (progress > 50) colorClass = "bg-blue-500"
    else if (progress > 0) colorClass = "bg-amber-500"

    return (
        <div className={cn("h-1 w-full bg-muted/50 rounded-full overflow-hidden", className)}>
            <div
                className={cn("h-full transition-all duration-300", colorClass)}
                style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
        </div>
    )
}
