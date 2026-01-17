"use client"

import { useState, useEffect } from "react"

export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T) => void] {
    // Use state to store the value
    // We initialize with a function to only read from localStorage once
    const [storedValue, setStoredValue] = useState<T>(initialValue)

    useEffect(() => {
        try {
            if (typeof window !== "undefined") {
                const item = window.localStorage.getItem(key)
                if (item) {
                    setStoredValue(JSON.parse(item))
                }
            }
        } catch (error) {
            console.error(error)
        }
    }, [key])

    // Return a wrapped version of useState's setter function that
    // persists the new value to localStorage.
    const setValue = (value: T) => {
        try {
            // Allow value to be a function so we have same API as useState
            const valueToStore = value instanceof Function ? value(storedValue) : value

            setStoredValue(valueToStore)

            if (typeof window !== "undefined") {
                window.localStorage.setItem(key, JSON.stringify(valueToStore))
            }
        } catch (error) {
            console.error(error)
        }
    }

    return [storedValue, setValue]
}
