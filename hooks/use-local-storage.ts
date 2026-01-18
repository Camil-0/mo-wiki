"use client"

import { useState, useEffect, useCallback } from "react"

export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
    // Initialize with a function to avoid hydration mismatch
    // On first render (SSR), use initialValue
    // On client, read from localStorage
    const [storedValue, setStoredValue] = useState<T>(initialValue)
    const [isHydrated, setIsHydrated] = useState(false)

    // Hydrate from localStorage after mount
    useEffect(() => {
        try {
            const item = window.localStorage.getItem(key)
            if (item) {
                setStoredValue(JSON.parse(item))
            }
        } catch (error) {
            console.error(`Error reading localStorage key "${key}":`, error)
        }
        setIsHydrated(true)
    }, [key])

    // Persist to localStorage when value changes (after hydration)
    const setValue = useCallback((value: T | ((prev: T) => T)) => {
        try {
            setStoredValue(prev => {
                const valueToStore = value instanceof Function ? value(prev) : value
                if (typeof window !== "undefined") {
                    window.localStorage.setItem(key, JSON.stringify(valueToStore))
                }
                return valueToStore
            })
        } catch (error) {
            console.error(`Error setting localStorage key "${key}":`, error)
        }
    }, [key])

    return [storedValue, setValue]
}
