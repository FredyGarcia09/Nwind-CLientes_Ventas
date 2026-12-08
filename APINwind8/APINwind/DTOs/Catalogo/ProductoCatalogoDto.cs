namespace APINwind.DTOs.Catalogo
{
    public class ProductoCatalogoDto
    {
        public int ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string Supplier { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? QuantityPerUnit { get; set; }
        public decimal? UnitPrice { get; set; }
        public int? UnitsInStock { get; set; }
        public bool Discontinued { get; set; }
    }
}
