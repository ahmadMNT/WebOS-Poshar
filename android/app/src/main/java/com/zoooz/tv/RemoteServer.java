package com.zoooz.tv;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * A very small web server for the phone remote. It only carries messages: each one a phone
 * sends is handed to the page, which decides what to do and what to answer.
 */
class RemoteServer {
    interface Page {
        void receive(int id, String body);
    }

    private static final int FIRST_PORT = 8765;
    private static final int MAX_BODY = 16 * 1024;

    private final Page page;
    private final ServerSocket socket;
    private final ExecutorService workers = Executors.newFixedThreadPool(6);
    private final Map<Integer, BlockingQueue<String>> waiting = new ConcurrentHashMap<>();
    private final AtomicInteger ids = new AtomicInteger();

    RemoteServer(Page page) throws IOException {
        this.page = page;
        socket = open();
        new Thread(this::accept, "phone-remote").start();
    }

    private static ServerSocket open() throws IOException {
        for (int port = FIRST_PORT; ; port++) {
            ServerSocket server = new ServerSocket();
            try {
                server.setReuseAddress(true);
                server.bind(new InetSocketAddress(port));
                return server;
            } catch (IOException taken) {
                server.close();
                if (port >= FIRST_PORT + 9) throw taken;
            }
        }
    }

    int port() {
        return socket.getLocalPort();
    }

    void reply(int id, String body) {
        BlockingQueue<String> answer = waiting.get(id);
        if (answer != null) answer.offer(body);
    }

    void close() {
        try {
            socket.close();
        } catch (IOException ignored) {
            // Already closed.
        }
        workers.shutdownNow();
    }

    private void accept() {
        while (!socket.isClosed()) {
            try {
                Socket phone = socket.accept();
                workers.execute(() -> serve(phone));
            } catch (IOException | RejectedExecutionException closing) {
                // The loop ends once the socket is closed.
            }
        }
    }

    private void serve(Socket phone) {
        try (Socket connection = phone) {
            connection.setSoTimeout(5000);
            InputStream in = new BufferedInputStream(connection.getInputStream());
            String request = line(in);
            int length = 0;
            for (String header = line(in); !header.isEmpty(); header = line(in)) {
                int colon = header.indexOf(':');
                if (colon > 0 && header.substring(0, colon).equalsIgnoreCase("content-length")) {
                    length = Integer.parseInt(header.substring(colon + 1).trim());
                }
            }
            if (!request.startsWith("POST /remote ") || length <= 0 || length > MAX_BODY) {
                respond(connection, "404 Not Found", "");
                return;
            }
            byte[] body = new byte[length];
            new DataInputStream(in).readFully(body);

            int id = ids.incrementAndGet();
            BlockingQueue<String> answer = new ArrayBlockingQueue<>(1);
            waiting.put(id, answer);
            try {
                page.receive(id, new String(body, StandardCharsets.UTF_8));
                // Adding a playlist or searching a big one can take a while.
                String reply = answer.poll(70, TimeUnit.SECONDS);
                if (reply == null) respond(connection, "504 Gateway Timeout", "");
                else respond(connection, "200 OK", reply);
            } finally {
                waiting.remove(id);
            }
        } catch (IOException | NumberFormatException dropped) {
            // A broken request: nothing to answer.
        } catch (InterruptedException stopping) {
            Thread.currentThread().interrupt();
        }
    }

    private static String line(InputStream in) throws IOException {
        ByteArrayOutputStream line = new ByteArrayOutputStream();
        for (int b = in.read(); b != -1 && b != '\n'; b = in.read()) {
            if (b != '\r') line.write(b);
            if (line.size() > 4096) throw new IOException("line too long");
        }
        return line.toString("UTF-8");
    }

    private static void respond(Socket connection, String status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        OutputStream out = connection.getOutputStream();
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: application/json\r\nContent-Length: " + bytes.length
                + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(bytes);
        out.flush();
    }

    /** This TV's address on the home network, or empty when it has none. */
    static String address() {
        try {
            for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!network.isUp() || network.isLoopback()) continue;
                for (InetAddress address : Collections.list(network.getInetAddresses())) {
                    if (address instanceof Inet4Address && address.isSiteLocalAddress()) return address.getHostAddress();
                }
            }
        } catch (SocketException ignored) {
            // No network to speak of.
        }
        return "";
    }
}
