
import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { ScrumCard, ScrumCardData, MemberInfo } from "./scrum-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconPlus, IconDots, IconPencil, IconTrash, IconPalette } from "@tabler/icons-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";

export interface ScrumStageData {
    _id: Id<"scrumStages">
    name: string
    color?: string
}

interface ScrumStageProps {
    stage: ScrumStageData
    cards: ScrumCardData[]
    members?: MemberInfo[]
    onAddCard?: (stageId: Id<"scrumStages">) => void
    onCardClick?: (card: ScrumCardData) => void
    onCardDelete?: (cardId: Id<"scrumCards">) => void
    onUpdateStage?: (stageId: Id<"scrumStages">, name?: string, color?: string) => void
    onDeleteStage?: (stageId: Id<"scrumStages">) => void
}

const STAGE_COLORS = [
    "#64748b", // slate
    "#3b82f6", // blue
    "#22c55e", // green
    "#eab308", // yellow
    "#f97316", // orange
    "#ef4444", // red
    "#a855f7", // purple
    "#ec4899", // pink
];

export function ScrumStage({ stage, cards, members, onAddCard, onCardClick, onCardDelete, onUpdateStage, onDeleteStage }: ScrumStageProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(stage.name);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [colorPopoverOpen, setColorPopoverOpen] = useState(false);

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
        isOver,
    } = useSortable({
        id: stage._id,
        data: {
            type: "Stage",
            stage,
        },
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const handleSaveName = () => {
        if (editName.trim() && editName !== stage.name) {
            onUpdateStage?.(stage._id, editName.trim());
        }
        setIsEditing(false);
    };

    const handleColorChange = (color: string) => {
        onUpdateStage?.(stage._id, undefined, color);
        setColorPopoverOpen(false);
    };

    if (isDragging) {
        return (
            <div
                ref={setNodeRef}
                style={style}
                className="w-[280px] shrink-0 rounded-xl bg-accent/30 border-2 border-dashed border-primary/40 h-full min-h-[400px]"
            />
        );
    }

    return (
        <>
            <div
                ref={setNodeRef}
                style={style}
                className={cn(
                    "w-[280px] shrink-0 flex flex-col h-full rounded-xl bg-muted/40 border transition-colors",
                    isOver ? "border-primary/60 bg-primary/5" : "border-border/50"
                )}
            >
                {/* Header - Draggable */}
                <div
                    {...attributes}
                    {...listeners}
                    className="flex items-center justify-between px-3 h-[52px] cursor-grab active:cursor-grabbing group/header shrink-0"
                >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: stage.color || "#64748b" }}
                        />
                        {isEditing ? (
                            <Input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                onBlur={handleSaveName}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") handleSaveName();
                                    if (e.key === "Escape") {
                                        setEditName(stage.name);
                                        setIsEditing(false);
                                    }
                                }}
                                className="h-7 text-sm font-semibold py-0 px-1"
                                autoFocus
                                onClick={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                            />
                        ) : (
                            <h3 className="font-semibold text-sm truncate">{stage.name}</h3>
                        )}
                        <span className="text-muted-foreground text-xs font-medium px-1.5 py-0.5 bg-background rounded-full border shrink-0">
                            {cards.length}
                        </span>
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-6 opacity-0 group-hover/header:opacity-100 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                            >
                                <IconDots className="size-3.5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => {
                                setEditName(stage.name);
                                setIsEditing(true);
                            }}>
                                <IconPencil className="mr-2 size-4" />
                                Renombrar
                            </DropdownMenuItem>
                            <Popover open={colorPopoverOpen} onOpenChange={setColorPopoverOpen}>
                                <PopoverTrigger asChild>
                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                        <IconPalette className="mr-2 size-4" />
                                        Cambiar color
                                    </DropdownMenuItem>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-3" align="start" side="right">
                                    <div className="flex gap-2">
                                        {STAGE_COLORS.map((color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                onClick={() => handleColorChange(color)}
                                                className={cn(
                                                    "size-7 rounded-full transition-all",
                                                    stage.color === color ? "ring-2 ring-offset-2 ring-primary" : "hover:scale-110"
                                                )}
                                                style={{ backgroundColor: color }}
                                            />
                                        ))}
                                    </div>
                                </PopoverContent>
                            </Popover>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setShowDeleteDialog(true)}
                            >
                                <IconTrash className="mr-2 size-4" />
                                Eliminar columna
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                {/* Cards List - Scrollable */}
                <div className="flex-1 overflow-y-auto px-2 pb-2 sidebar-scroll">
                    <SortableContext items={cards.map(c => c._id)} strategy={verticalListSortingStrategy}>
                        <div className="flex flex-col gap-2">
                            {cards.map((card) => (
                                <ScrumCard
                                    key={card._id}
                                    card={card}
                                    members={members}
                                    onClick={() => onCardClick?.(card)}
                                    onDelete={() => onCardDelete?.(card._id)}
                                />
                            ))}

                            {/* Add Card Placeholder - looks like an empty card */}
                            <button
                                onClick={() => onAddCard?.(stage._id)}
                                className={cn(
                                    "flex items-center justify-center gap-2 w-full min-h-[60px] rounded-lg border-2 border-dashed",
                                    "border-muted-foreground/20 text-muted-foreground/60 hover:border-primary/40 hover:text-primary/80",
                                    "transition-colors bg-transparent hover:bg-primary/5 cursor-pointer"
                                )}
                            >
                                <IconPlus className="size-4" />
                                <span className="text-sm font-medium">Añadir tarjeta</span>
                            </button>
                        </div>
                    </SortableContext>
                </div>
            </div>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar columna?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción eliminará la columna "{stage.name}" y todas sus tarjetas ({cards.length} tarjetas).
                            Esta acción no se puede deshacer.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => onDeleteStage?.(stage._id)}
                        >
                            Eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
