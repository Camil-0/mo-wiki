
"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { IconBell, IconCheck, IconX, IconUser, IconBriefcase } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

type NotificationType =
    | "mention"
    | "assigned"
    | "due_soon"
    | "card_moved"
    | "workspace_invite"
    | "invite_accepted"
    | "invite_declined"
    | "removed_from_workspace"

interface Notification {
    _id: Id<"notifications">
    userId: string
    workspaceId: Id<"workspaces">
    type: NotificationType
    title: string
    message: string
    cardId?: Id<"scrumCards">
    boardId?: Id<"scrumBoards">
    pageId?: Id<"pages">
    invitationId?: Id<"invitations">
    fromUserId?: string
    isRead: boolean
    createdAt: number
    workspaceName?: string
    workspaceSlug?: string
    fromUserName?: string
    fromUserAvatar?: string
}

export function NotificationBell() {
    const router = useRouter()
    const unreadCount = useQuery(api.notifications.getUnreadCount) || 0
    const notifications = useQuery(api.notifications.getNotifications, { limit: 15 }) as Notification[] | undefined
    const markAllAsRead = useMutation(api.notifications.markAllAsRead)
    const markAsRead = useMutation(api.notifications.markAsRead)
    const deleteNotification = useMutation(api.notifications.deleteNotification)
    const acceptInvitation = useMutation(api.workspaces.acceptInvitation)
    const declineInvitation = useMutation(api.workspaces.declineInvitation)

    const [isOpen, setIsOpen] = useState(false)
    const [loadingAction, setLoadingAction] = useState<string | null>(null)

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open)
        // Don't auto-mark as read anymore, let user interact
    }

    const handleMarkAllAsRead = async () => {
        try {
            await markAllAsRead()
        } catch (error) {
            console.error("Error marking all as read:", error)
        }
    }

    const handleAcceptInvitation = async (notification: Notification) => {
        setLoadingAction(`accept-${notification._id}`)
        try {
            const result = await acceptInvitation({ workspaceId: notification.workspaceId })
            await markAsRead({ notificationId: notification._id })
            toast.success("Invitación aceptada")
            setIsOpen(false)
            if (result.slug) {
                router.push(`/${result.slug}`)
            }
        } catch (error) {
            console.error("Error accepting invitation:", error)
            toast.error("Error al aceptar la invitación")
        } finally {
            setLoadingAction(null)
        }
    }

    const handleDeclineInvitation = async (notification: Notification) => {
        setLoadingAction(`decline-${notification._id}`)
        try {
            await declineInvitation({ workspaceId: notification.workspaceId })
            await deleteNotification({ notificationId: notification._id })
            toast.success("Invitación rechazada")
        } catch (error) {
            console.error("Error declining invitation:", error)
            toast.error("Error al rechazar la invitación")
        } finally {
            setLoadingAction(null)
        }
    }

    const handleNotificationClick = async (notification: Notification) => {
        // Mark as read
        if (!notification.isRead) {
            await markAsRead({ notificationId: notification._id })
        }

        // Navigate based on notification type
        if (notification.type === "assigned" || notification.type === "card_moved" || notification.type === "mention" || notification.type === "due_soon") {
            // Navigate to the workspace/board
            if (notification.workspaceSlug) {
                setIsOpen(false)
                router.push(`/${notification.workspaceSlug}`)
            }
        } else if (notification.type === "invite_accepted" || notification.type === "invite_declined") {
            // Just mark as read, no navigation needed
        }
    }

    const getNotificationIcon = (type: NotificationType) => {
        switch (type) {
            case "workspace_invite":
                return <IconBriefcase className="size-4 text-blue-500" />
            case "invite_accepted":
                return <IconCheck className="size-4 text-green-500" />
            case "invite_declined":
                return <IconX className="size-4 text-red-500" />
            case "assigned":
                return <IconUser className="size-4 text-purple-500" />
            case "removed_from_workspace":
                return <IconX className="size-4 text-orange-500" />
            default:
                return <IconBell className="size-4 text-muted-foreground" />
        }
    }

    const renderNotificationContent = (notification: Notification) => {
        // For workspace invitations, show special UI with accept/decline buttons
        if (notification.type === "workspace_invite") {
            return (
                <div className="flex flex-col gap-2">
                    <div className="flex items-start gap-2">
                        {notification.fromUserAvatar ? (
                            <Avatar className="size-8 shrink-0">
                                <AvatarImage src={notification.fromUserAvatar} />
                                <AvatarFallback>{notification.fromUserName?.[0] || "?"}</AvatarFallback>
                            </Avatar>
                        ) : (
                            <div className="size-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
                                {getNotificationIcon(notification.type)}
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm leading-tight">{notification.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                <span className="font-medium">{notification.fromUserName || "Alguien"}</span>
                                {" te invitó a "}
                                <span className="font-medium">{notification.workspaceName || "un workspace"}</span>
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2 ml-10">
                        <Button
                            size="sm"
                            variant="default"
                            className="h-7 text-xs"
                            onClick={(e) => {
                                e.stopPropagation()
                                handleAcceptInvitation(notification)
                            }}
                            disabled={loadingAction === `accept-${notification._id}`}
                        >
                            <IconCheck className="size-3 mr-1" />
                            Aceptar
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={(e) => {
                                e.stopPropagation()
                                handleDeclineInvitation(notification)
                            }}
                            disabled={loadingAction === `decline-${notification._id}`}
                        >
                            <IconX className="size-3 mr-1" />
                            Rechazar
                        </Button>
                    </div>
                </div>
            )
        }

        // For other notification types
        return (
            <div className="flex items-start gap-2">
                {notification.fromUserAvatar ? (
                    <Avatar className="size-8 shrink-0">
                        <AvatarImage src={notification.fromUserAvatar} />
                        <AvatarFallback>{notification.fromUserName?.[0] || "?"}</AvatarFallback>
                    </Avatar>
                ) : (
                    <div className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                        {getNotificationIcon(notification.type)}
                    </div>
                )}
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-sm leading-tight">{notification.title}</p>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
                            {formatDistanceToNow(notification.createdAt, { addSuffix: true, locale: es })}
                        </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {notification.message}
                    </p>
                    {notification.workspaceName && notification.type !== "removed_from_workspace" && (
                        <p className="text-[10px] text-muted-foreground/70 mt-1">
                            en {notification.workspaceName}
                        </p>
                    )}
                </div>
            </div>
        )
    }

    return (
        <Popover open={isOpen} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative size-8 text-muted-foreground">
                    <IconBell className="size-4" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-96 p-0" align="end">
                <div className="flex items-center justify-between border-b px-4 py-3 bg-muted/40">
                    <h4 className="font-semibold text-sm">Notificaciones</h4>
                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <>
                                <Badge variant="secondary" className="text-xs">{unreadCount} nuevas</Badge>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-xs text-muted-foreground hover:text-foreground"
                                    onClick={handleMarkAllAsRead}
                                >
                                    Marcar leídas
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <ScrollArea className="h-[400px]">
                    {notifications === undefined ? (
                        <div className="p-4 text-center text-xs text-muted-foreground">Cargando...</div>
                    ) : notifications.length === 0 ? (
                        <div className="p-8 text-center text-muted-foreground">
                            <IconBell className="mx-auto size-8 opacity-20 mb-2" />
                            <p className="text-sm text-balance">No tienes notificaciones</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            {notifications.map((notification) => (
                                <div
                                    key={notification._id}
                                    className={cn(
                                        "border-b p-3 text-sm transition-colors last:border-0",
                                        !notification.isRead && "bg-blue-50/50 dark:bg-blue-950/20",
                                        notification.type !== "workspace_invite" && "cursor-pointer hover:bg-muted/50"
                                    )}
                                    onClick={() => {
                                        if (notification.type !== "workspace_invite") {
                                            handleNotificationClick(notification)
                                        }
                                    }}
                                >
                                    {renderNotificationContent(notification)}
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </PopoverContent>
        </Popover>
    )
}
