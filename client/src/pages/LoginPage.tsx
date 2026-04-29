import { useState } from "react";
import { Box, Button, Flex, Heading, Input, Text, VStack } from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { RouterBox } from "@/components/RouterBox";
import { C } from "@/theme/colors";

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await login(email, password);
      nav("/my");
    } catch {
      setErr("Неверный email или пароль");
    }
  };

  const inputProps = {
    py: "0.5rem",
    px: "0.65rem",
    borderRadius: C.radius,
    border: `1px solid ${C.border}`,
    bg: C.bg,
    color: C.text,
    fontSize: "0.95rem",
  };

  return (
    <Flex minH="100vh" align="center" justify="center" p={6} bg={C.bg}>
      <Box as="form" onSubmit={submit} w="100%" maxW="400px" p={6} borderRadius={C.radiusLg} border={`1px solid ${C.border}`} bg={C.surface}>
        <Heading as="h1" size="lg" mb={4}>
          Вход
        </Heading>
        {err ? (
          <Text color={C.danger} fontSize="0.85rem" mb={2}>
            {err}
          </Text>
        ) : null}
        <VStack align="stretch" gap={3}>
          <Box as="label" display="flex" flexDirection="column" gap={1} fontSize="0.8rem" color={C.muted}>
            Email
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" {...inputProps} />
          </Box>
          <Box as="label" display="flex" flexDirection="column" gap={1} fontSize="0.8rem" color={C.muted}>
            Пароль
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" {...inputProps} />
          </Box>
          <Button type="submit" w="100%" mt={2} py="0.55rem" fontWeight={700} borderRadius={C.radius} border="none" bg={C.orange} color="#000" _hover={{ bg: C.orangeHover }}>
            Войти
          </Button>
        </VStack>
        <Text mt={4} fontSize="0.85rem" color={C.muted}>
          Нет аккаунта?{" "}
          <RouterBox to="/register" display="inline" color={C.orange} fontWeight={600} _hover={{ color: C.orangeHover }}>
            Регистрация
          </RouterBox>
        </Text>
      </Box>
    </Flex>
  );
}
