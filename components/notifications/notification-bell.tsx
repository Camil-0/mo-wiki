
"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { IconBell } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

export function NotificationBell() {
    // const unreadCount = useQuery(api.notifications.getUnreadCount) || 0
    // const notifications = useQuery(api.notifications.getNotifications, { limit: 10 })
    // const markAllAsRead = useMutation(api.notifications.markAllAsRead)
    const unreadCount = 0
    const notifications: any[] = []
    const markAllAsRead = () => { }

    const [isOpen, setIsOpen] = useState(false)

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open)
        if (open && unreadCount > 0) {
            markAllAsRead()
        }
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
            <PopoverContent className="w-80 p-0" align="end">
                <div className="flex items-center justify-between border-b px-4 py-3 bg-muted/40">
                    <h4 className="font-semibold text-sm">Notificaciones</h4>
                    {unreadCount > 0 && <Badge variant="secondary" className="text-xs">{unreadCount} nuevas</Badge>}
                </div>

                <ScrollArea className="h-[300px]">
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
                                        "flex flex-col gap-1 border-b p-3 text-sm transition-colors hover:bg-muted/50 last:border-0",
                                        !notification.isRead && "bg-blue-50/50 dark:bg-blue-950/20"
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="font-medium leading-none">{notification.title}</p>
                                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                            {formatDistanceToNow(notification.createdAt, { addSuffix: true, locale: es })}
                                        </span>
                                    </div>
                                    <p className="text-muted-foreground line-clamp-2 text-xs">
                                        {notification.message}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </PopoverContent>
        </Popover>
    )
}
