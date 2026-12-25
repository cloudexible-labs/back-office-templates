import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "react-email";

// A plain starting point. Change the colors, font and words to suit your product.
const product = {
  name: "Your product",
  url: "https://example.com",
  address: "Your company, 1 Example Street, Example City",
};

const update = {
  title: "The one thing worth opening this for",
  intro: "One or two sentences on what people can do now that they couldn't before.",
  also: [
    { title: "A second change", text: "What it does, in one sentence." },
    { title: "A third change", text: "What it does, in one sentence." },
  ],
};

export default function ProductUpdateEmail() {
  return (
    <Html lang="en">
      <Head />
      <Preview>{update.intro}</Preview>
      <Body style={{ backgroundColor: "#ffffff", color: "#1b1b1b", fontFamily: "Helvetica, Arial, sans-serif" }}>
        <Container style={{ maxWidth: "560px", padding: "24px 16px" }}>
          <Text style={{ fontWeight: 600 }}>{product.name}</Text>
          <Heading as="h1" style={{ fontSize: "24px", lineHeight: "32px" }}>
            {update.title}
          </Heading>
          <Text style={{ fontSize: "16px", lineHeight: "24px" }}>{update.intro}</Text>
          <Button
            href={product.url}
            style={{ backgroundColor: "#1b1b1b", borderRadius: "6px", color: "#ffffff", padding: "12px 18px" }}
          >
            Try it
          </Button>
          <Section style={{ marginTop: "24px" }}>
            {update.also.map((item) => (
              <Text key={item.title} style={{ fontSize: "16px", lineHeight: "24px" }}>
                <strong>{item.title}.</strong> {item.text}
              </Text>
            ))}
          </Section>
          <Hr />
          <Text style={{ color: "#666666", fontSize: "12px", lineHeight: "18px" }}>
            {product.address}
            <br />
            {/* The email plugin replaces this with each person's own link. */}
            <Link href="{{unsubscribe_url}}">Unsubscribe</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
